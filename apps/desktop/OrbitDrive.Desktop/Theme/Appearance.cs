using System.Globalization;
using System.Runtime.InteropServices;
using System.Windows;
using System.Windows.Interop;
using System.Windows.Media;
using Microsoft.Win32;

namespace OrbitDrive.Desktop;

/// <summary>
/// Whether motion is allowed. Components animate only while this is true; it follows the Windows "Animation effects" setting
/// (<see cref="SystemParameters.ClientAreaAnimation"/>). It is an inherited property set on each window, so templates can use it in triggers.
/// </summary>
public static class Motion
{
    public static readonly DependencyProperty AllowedProperty = DependencyProperty.RegisterAttached("Allowed", typeof(bool), typeof(Motion),
        new FrameworkPropertyMetadata(SystemParameters.ClientAreaAnimation, FrameworkPropertyMetadataOptions.Inherits));

    public static bool GetAllowed(DependencyObject element) => (bool)element.GetValue(AllowedProperty);
    public static void SetAllowed(DependencyObject element, bool value) => element.SetValue(AllowedProperty, value);

    /// <summary>True while Windows animation effects are on. Code that animates asks this each time, so the setting is honoured as it changes.</summary>
    public static bool Enabled => SystemParameters.ClientAreaAnimation;

    /// <summary>Keeps <see cref="AllowedProperty"/> on a window in step with the Windows setting.</summary>
    public static void Follow(Window window)
    {
        window.SetValue(AllowedProperty, Enabled);
        System.ComponentModel.PropertyChangedEventHandler handler = (_, e) =>
        {
            if (e.PropertyName == nameof(SystemParameters.ClientAreaAnimation)) window.Dispatcher.BeginInvoke(() => window.SetValue(AllowedProperty, Enabled));
        };
        SystemParameters.StaticPropertyChanged += handler;
        window.Closed += (_, _) => SystemParameters.StaticPropertyChanged -= handler;
    }
}

/// <summary>
/// Presentation only: the brand colours (light, dark or Windows high contrast), the Windows 11 Mica backdrop, and the CI-only zoom.
/// Tokens.xaml holds the light values; this replaces the same keys on the application when the theme is dark or high contrast.
/// </summary>
public static class Appearance
{
    private const int DwmUseImmersiveDarkMode = 20, DwmWindowCornerPreference = 33, DwmSystemBackdropType = 38;
    private const int BackdropMica = 2, CornerRound = 2, FirstBuildWithBackdrop = 22621;

    [StructLayout(LayoutKind.Sequential)]
    private struct Margins { public int Left, Right, Top, Bottom; }

    [DllImport("dwmapi.dll")] private static extern int DwmSetWindowAttribute(IntPtr hwnd, int attribute, ref int value, int size);
    [DllImport("dwmapi.dll")] private static extern int DwmExtendFrameIntoClientArea(IntPtr hwnd, ref Margins margins);
    [DllImport("dwmapi.dll")] private static extern int DwmIsCompositionEnabled(out bool enabled);

    private static string _choice = "system";
    private static bool _backdropActive;

    /// <summary>True when the dark theme is in effect (what the console was asked to follow, or else the Windows app mode).</summary>
    public static bool IsDark => _choice switch
    {
        "dark" => true,
        "light" => false,
        _ => Registry.GetValue(@"HKEY_CURRENT_USER\Software\Microsoft\Windows\CurrentVersion\Themes\Personalize", "AppsUseLightTheme", 1) is 0,
    };

    /// <summary>
    /// Only for screenshots in CI: ORBITDRIVE_UI_ZOOM=1.5 lays the window out as it would be at 150 % display scaling (a layout scale, not a real display scale).
    /// Ignored (1.0) when unset or not a number from 1 to 3.
    /// </summary>
    public static double Zoom { get; } =
        double.TryParse(Environment.GetEnvironmentVariable("ORBITDRIVE_UI_ZOOM"), NumberStyles.Float, CultureInfo.InvariantCulture, out var z) && z is >= 1 and <= 3 ? z : 1.0;

    /// <summary>Applies the brand colours now and again whenever Windows changes theme, accent or high contrast. Call once, before the first window.</summary>
    public static void Apply(Application app, string themeChoice)
    {
        _choice = themeChoice;
        Refresh(app);
        void Later() => app.Dispatcher.BeginInvoke(() => Refresh(app));
        SystemEvents.UserPreferenceChanged += (_, _) => Later();
        SystemParameters.StaticPropertyChanged += (_, e) => { if (e.PropertyName == nameof(SystemParameters.HighContrast)) Later(); };
    }

    private static void Refresh(Application app)
    {
        var dark = IsDark;
        var hc = SystemParameters.HighContrast;
        var r = app.Resources;
        if (hc)
        {
            r["Brand.Accent"] = SystemColors.HighlightBrush;
            r["Brand.OnAccent"] = SystemColors.HighlightTextBrush;
            r["Brand.AccentSoft"] = Brushes.Transparent;   // selection is the Highlight bar and outline, so text keeps its own colour
            r["Brand.Link"] = SystemColors.HotTrackBrush;
            r["Brand.NavSelectedText"] = SystemColors.HighlightBrush;
            r["Brand.Ink"] = SystemColors.ControlTextBrush;
            r["Brand.Backdrop"] = SystemColors.WindowBrush;
            r["Brand.Layer"] = SystemColors.WindowBrush;
            r["Brand.Flyout"] = SystemColors.WindowBrush;
            r["Brand.FlyoutSolid"] = SystemColors.WindowBrush;
            r["Brand.Surface"] = SystemColors.WindowBrush;
            r["Brand.Control"] = SystemColors.ControlBrush;
            r["Brand.Line"] = SystemColors.WindowTextBrush;
            r["Brand.LineStrong"] = SystemColors.WindowTextBrush;
            r["Brand.Hover"] = Brushes.Transparent;
            r["Brand.Track"] = SystemColors.GrayTextBrush;
            return;
        }
        r["Brand.Accent"] = Solid(dark ? "#60CDFF" : "#005FB8");
        r["Brand.OnAccent"] = Solid(dark ? "#00263D" : "#FFFFFF");
        r["Brand.AccentSoft"] = Solid(dark ? "#2460CDFF" : "#1A005FB8");
        r["Brand.Link"] = Solid(dark ? "#60CDFF" : "#005FB8");
        r["Brand.NavSelectedText"] = Solid(dark ? "#60CDFF" : "#005FB8");
        r["Brand.Ink"] = Solid(dark ? "#FFFFFF" : "#1A1A1A");
        r["Brand.Backdrop"] = _backdropActive ? Brushes.Transparent : Solid(dark ? "#1B1C20" : "#F5F5F2");
        r["Brand.Flyout"] = Solid(dark ? "#D92B2B2B" : "#E6F5F5F2");
        r["Brand.FlyoutSolid"] = Solid(dark ? "#2B2B2B" : "#F5F5F2");
        r["Brand.Layer"] = Solid(dark ? "#0DFFFFFF" : "#80FFFFFF");
        r["Brand.Surface"] = Solid(dark ? "#0FFFFFFF" : "#FFFFFFFF");
        r["Brand.Control"] = Solid(dark ? "#14FFFFFF" : "#B3FFFFFF");
        r["Brand.Line"] = Solid(dark ? "#21FFFFFF" : "#D8D8D1");
        r["Brand.LineStrong"] = Solid(dark ? "#3AFFFFFF" : "#B9B9B0");
        r["Brand.Hover"] = Solid(dark ? "#14FFFFFF" : "#0F000000");
        r["Brand.Track"] = Solid(dark ? "#2EFFFFFF" : "#1F000000");
    }

    private static SolidColorBrush Solid(string hex)
    {
        var brush = new SolidColorBrush((Color)ColorConverter.ConvertFromString(hex));
        brush.Freeze();
        return brush;
    }

    /// <summary>Rounded corners and a dark title bar for a small borderless window (the tray flyout) on Windows 11; ignored where unsupported. No backdrop: it keeps its solid colour.</summary>
    public static void RoundCorners(Window window)
    {
        try
        {
            var hwnd = new WindowInteropHelper(window).Handle;
            if (hwnd == IntPtr.Zero) return;
            var dark = IsDark ? 1 : 0;
            var corner = CornerRound;
            _ = DwmSetWindowAttribute(hwnd, DwmUseImmersiveDarkMode, ref dark, sizeof(int));
            if (Environment.OSVersion.Version.Build >= FirstBuildWithBackdrop) _ = DwmSetWindowAttribute(hwnd, DwmWindowCornerPreference, ref corner, sizeof(int));
        }
        catch (Exception e) when (e is DllNotFoundException or EntryPointNotFoundException) { /* no desktop window manager API: nothing to round */ }
    }

    /// <summary>
    /// Windows 11 (build 22621 or later) with desktop composition and no high contrast: the window's backdrop becomes Mica and the window background turns
    /// transparent so it shows. Returns false, changing nothing, anywhere else: the solid <c>Brand.Backdrop</c> colour then stays, which is the fallback for
    /// Windows 10, for high contrast and for when Windows refuses.
    /// </summary>
    public static bool TryBackdrop(Window window)
    {
        try
        {
            var hwnd = new WindowInteropHelper(window).Handle;
            var dark = IsDark ? 1 : 0;
            if (hwnd == IntPtr.Zero) return false;
            _ = DwmSetWindowAttribute(hwnd, DwmUseImmersiveDarkMode, ref dark, sizeof(int));   // dark title bar; ignored where unsupported
            if (Environment.OSVersion.Version.Build < FirstBuildWithBackdrop || SystemParameters.HighContrast) return false;
            if (DwmIsCompositionEnabled(out var composed) != 0 || !composed) return false;
            if (HwndSource.FromHwnd(hwnd) is not { } source) return false;
            var type = BackdropMica;
            if (DwmSetWindowAttribute(hwnd, DwmSystemBackdropType, ref type, sizeof(int)) != 0) return false;
            var margins = new Margins { Left = -1, Right = -1, Top = -1, Bottom = -1 };
            if (DwmExtendFrameIntoClientArea(hwnd, ref margins) != 0) return false;
            source.CompositionTarget.BackgroundColor = Colors.Transparent;
            _backdropActive = true;
            Application.Current.Resources["Brand.Backdrop"] = Brushes.Transparent;
            return true;
        }
        catch (Exception e) when (e is DllNotFoundException or EntryPointNotFoundException or InvalidOperationException or System.ComponentModel.Win32Exception)
        {
            return false;   // no desktop composition here: keep the solid colour
        }
    }
}
