using System.Windows;
using System.Windows.Automation.Peers;
using System.Windows.Controls;
using System.Windows.Media;
using System.Windows.Media.Animation;
using System.Windows.Shapes;
using Path = System.Windows.Shapes.Path;

namespace OrbitDrive.Desktop.Controls;

/// <summary>
/// The orbit motif from the MyOrbitDrive logo as a calm status indicator: a folder inside a tilted ring. While <see cref="Kind"/> is Good (sharing is on) a dot
/// travels slowly round the ring; in every other state the dot rests (or is hidden for a problem) and the ring is dimmed or dotted. Colour also follows the
/// state, but the words next to it carry the meaning: this is decoration, hidden from screen readers. With Windows animation effects off it never moves.
/// Presentation only: it reads <see cref="Kind"/> (bound to the view model's existing status kind) and changes nothing.
/// </summary>
public sealed class OrbitMark : UserControl
{
    public static readonly DependencyProperty KindProperty = DependencyProperty.Register(nameof(Kind), typeof(StatusKind), typeof(OrbitMark),
        new PropertyMetadata(StatusKind.Neutral, (d, _) => ((OrbitMark)d).Refresh()));

    public StatusKind Kind { get => (StatusKind)GetValue(KindProperty); set => SetValue(KindProperty, value); }

    private const string FolderPath = "M20.5 24.6a3.2 3.2 0 0 1 3.2-3.2h6.6l3.6 4H40.3a3.2 3.2 0 0 1 3.2 3.2V39a3.2 3.2 0 0 1-3.2 3.2H23.7a3.2 3.2 0 0 1-3.2-3.2Z";
    private static readonly Point Rest = new(57, 32);

    private readonly Path _back = new() { StrokeThickness = 2.8, StrokeStartLineCap = PenLineCap.Round, StrokeEndLineCap = PenLineCap.Round, StrokeDashCap = PenLineCap.Round };
    private readonly Path _front = new() { StrokeThickness = 2.8, StrokeStartLineCap = PenLineCap.Round, StrokeEndLineCap = PenLineCap.Round, StrokeDashCap = PenLineCap.Round };
    private readonly Path _folder = new() { Data = Geometry.Parse(FolderPath) };
    private readonly Path _dot = new() { Data = new EllipseGeometry(new Point(0, 0), 3.4, 3.4) };
    private readonly MatrixTransform _dotMove = new(new Matrix(1, 0, 0, 1, Rest.X, Rest.Y));
    private readonly PathGeometry _orbit;
    private bool _running;

    public OrbitMark()
    {
        IsTabStop = false; Focusable = false; IsHitTestVisible = false;
        Width = 112; Height = 112;

        _back.Data = Geometry.Parse("M7 32A25 13 0 0 1 57 32");
        _front.Data = Geometry.Parse("M7 32A25 13 0 0 0 57 32");
        _orbit = PathGeometry.CreateFromGeometry(Geometry.Parse("M7 32A25 13 0 0 1 57 32A25 13 0 0 1 7 32"));
        _dot.RenderTransform = _dotMove;

        var tilt = new Canvas { Width = 64, Height = 64, RenderTransform = new RotateTransform(-28, 32, 32) };
        tilt.Children.Add(_back);
        var plane = new Canvas { Width = 64, Height = 64 };
        plane.Children.Add(tilt);
        plane.Children.Add(_folder);
        var tiltFront = new Canvas { Width = 64, Height = 64, RenderTransform = new RotateTransform(-28, 32, 32) };
        tiltFront.Children.Add(_front);
        tiltFront.Children.Add(_dot);
        plane.Children.Add(tiltFront);
        Content = new Viewbox { Stretch = Stretch.Uniform, Child = plane };

        _back.SetResourceReference(Shape.StrokeProperty, "Brand.Ink");
        _front.SetResourceReference(Shape.StrokeProperty, "Brand.Ink");
        Loaded += (_, _) => Refresh();
        Unloaded += (_, _) => Stop();
        IsVisibleChanged += (_, _) => Refresh();
        Refresh();
    }

    private void Refresh()
    {
        var kind = Kind;
        var key = kind switch
        {
            StatusKind.Good => "Brand.Accent",
            StatusKind.Warning => "SystemFillColorCautionBrush",
            StatusKind.Critical => "SystemFillColorCriticalBrush",
            _ => "SystemFillColorNeutralBrush",
        };
        _folder.SetResourceReference(Shape.FillProperty, key);
        _dot.SetResourceReference(Shape.FillProperty, "Brand.Accent");
        var ringOpacity = kind == StatusKind.Good ? 1.0 : kind == StatusKind.Neutral ? 0.55 : 0.8;
        _back.Opacity = _front.Opacity = ringOpacity;
        // A problem breaks the ring into dots; anything else is a whole ring.
        var dashes = kind is StatusKind.Warning or StatusKind.Critical ? new DoubleCollection { 0.05, 2.4 } : null;
        _back.StrokeDashArray = dashes; _front.StrokeDashArray = dashes?.Clone();
        _dot.Visibility = kind == StatusKind.Critical ? Visibility.Hidden : Visibility.Visible;

        if (kind == StatusKind.Good && IsLoaded && IsVisible && Motion.Enabled) Start(); else Stop();
    }

    private void Start()
    {
        if (_running) return;
        _running = true;
        var travel = new MatrixAnimationUsingPath { PathGeometry = _orbit, Duration = TimeSpan.FromSeconds(8), RepeatBehavior = RepeatBehavior.Forever };
        _dotMove.BeginAnimation(MatrixTransform.MatrixProperty, travel);
    }

    private void Stop()
    {
        _dotMove.BeginAnimation(MatrixTransform.MatrixProperty, null);
        _dotMove.Matrix = new Matrix(1, 0, 0, 1, Rest.X, Rest.Y);
        _running = false;
    }

    /// <summary>No automation peer: this is decoration, so screen readers and UI Automation skip it. The status text beside it is what they read.</summary>
    protected override AutomationPeer? OnCreateAutomationPeer() => null;
}
