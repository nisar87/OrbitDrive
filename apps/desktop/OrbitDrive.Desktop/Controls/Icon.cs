using System.Windows;
using System.Windows.Media;

namespace OrbitDrive.Desktop.Controls;

/// <summary>
/// One line icon from Theme/Icons.xaml: a 24 x 24 drawing with a 1.6 stroke, round caps and joins (the website's icon style), scaled to <see cref="IconSize"/>.
/// The stroke follows the inherited foreground, so an icon in a button, a pill or a nav item takes that control's text colour (and a Windows high-contrast
/// colour). <see cref="Kind"/> is an icon name ("Home") or, for the glyph strings the view models still hand out, a Segoe Fluent Icons code point.
/// Decorative: it is hidden from screen readers, the text next to it carries the meaning.
/// </summary>
public sealed class Icon : FrameworkElement
{
    private const double Cells = 24, Weight = 1.6;

    // The code points the view models and view code-behind use (nav items, status glyphs, pills), mapped to the one icon set.
    private static readonly Dictionary<string, string> FromGlyph = new()
    {
        [""] = "Home", [""] = "Folder", [""] = "Device", [""] = "Activity", [""] = "Settings",
        [""] = "Check", [""] = "Pause", [""] = "Sync", [""] = "Warning", [""] = "Error",
        [""] = "Alert", [""] = "Info", [""] = "Upload", [""] = "Lock",
    };

    public static readonly DependencyProperty KindProperty = DependencyProperty.Register(nameof(Kind), typeof(string), typeof(Icon),
        new FrameworkPropertyMetadata("", FrameworkPropertyMetadataOptions.AffectsRender));
    public static readonly DependencyProperty IconSizeProperty = DependencyProperty.Register(nameof(IconSize), typeof(double), typeof(Icon),
        new FrameworkPropertyMetadata(20.0, FrameworkPropertyMetadataOptions.AffectsMeasure | FrameworkPropertyMetadataOptions.AffectsRender));
    public static readonly DependencyProperty ForegroundProperty = System.Windows.Documents.TextElement.ForegroundProperty.AddOwner(typeof(Icon),
        new FrameworkPropertyMetadata(SystemColors.ControlTextBrush, FrameworkPropertyMetadataOptions.AffectsRender | FrameworkPropertyMetadataOptions.Inherits));

    static Icon()
    {
        FocusableProperty.OverrideMetadata(typeof(Icon), new FrameworkPropertyMetadata(false));
        IsHitTestVisibleProperty.OverrideMetadata(typeof(Icon), new UIPropertyMetadata(false));
    }

    public string Kind { get => (string)GetValue(KindProperty); set => SetValue(KindProperty, value); }
    public double IconSize { get => (double)GetValue(IconSizeProperty); set => SetValue(IconSizeProperty, value); }
    public Brush Foreground { get => (Brush)GetValue(ForegroundProperty); set => SetValue(ForegroundProperty, value); }

    protected override Size MeasureOverride(Size availableSize) => new(IconSize, IconSize);

    protected override void OnRender(DrawingContext dc)
    {
        var name = Kind ?? "";
        if (FromGlyph.TryGetValue(name, out var mapped)) name = mapped;
        if (name.Length == 0 || TryFindResource("Icon." + name) is not Geometry geometry) return;
        var scale = IconSize / Cells;
        var pen = new Pen(Foreground, Weight) { StartLineCap = PenLineCap.Round, EndLineCap = PenLineCap.Round, LineJoin = PenLineJoin.Round };
        dc.PushTransform(new ScaleTransform(scale, scale));
        dc.DrawGeometry(null, pen, geometry);
        dc.Pop();
    }
}
