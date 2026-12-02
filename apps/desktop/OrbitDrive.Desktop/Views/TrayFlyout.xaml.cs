using System.Windows;
using System.Windows.Input;

namespace OrbitDrive.Desktop.Views;

/// <summary>The small window that opens from the notification-area icon. It closes when it loses focus or on Escape, and sits above the taskbar corner.</summary>
public partial class TrayFlyout : Window
{
    private bool _closing;

    public TrayFlyout(object viewModel)
    {
        InitializeComponent();
        DataContext = viewModel;
        Motion.Follow(this);
        var zoom = Appearance.Zoom;
        if (zoom > 1)
        {
            var inner = (UIElement)Content;
            Content = null;
            Content = new System.Windows.Controls.Decorator { Child = inner, LayoutTransform = new System.Windows.Media.ScaleTransform(zoom, zoom) };
            Width *= zoom;
        }
        SourceInitialized += (_, _) => Appearance.TryBackdrop(this, transient: true);   // acrylic and rounded corners on Windows 11; a solid colour elsewhere
        // The mark follows the state the flyout was opened with: moving while sharing is on, still otherwise (the words say the same).
        if (viewModel is ViewModels.TrayFlyoutViewModel model)
            Mark.Kind = model.CanTogglePause ? (model.PauseText == "Pause sharing" ? Controls.StatusKind.Good : Controls.StatusKind.Neutral) : Controls.StatusKind.Warning;
        Loaded += (_, _) =>
        {
            var area = SystemParameters.WorkArea;
            Left = area.Right - ActualWidth - 12;
            Top = area.Bottom - ActualHeight - 12;
            Activate();
        };
        Deactivated += (_, _) => CloseOnce();
        PreviewKeyDown += (_, e) => { if (e.Key == Key.Escape) { CloseOnce(); e.Handled = true; } };
    }

    /// <summary>Any button closes the flyout after its command has run.</summary>
    protected override void OnPreviewMouseUp(MouseButtonEventArgs e)
    {
        base.OnPreviewMouseUp(e);
        if (e.OriginalSource is DependencyObject source && FindButton(source)) Dispatcher.InvokeAsync(CloseOnce);
    }

    private static bool FindButton(DependencyObject node)
    {
        for (var current = node; current is not null; current = System.Windows.Media.VisualTreeHelper.GetParent(current))
            if (current is System.Windows.Controls.Button) return true;
        return false;
    }

    private void CloseOnce() { if (_closing) return; _closing = true; Close(); }
}
