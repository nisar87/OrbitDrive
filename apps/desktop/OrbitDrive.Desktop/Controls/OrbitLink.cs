using System.Windows;
using System.Windows.Automation.Peers;
using System.Windows.Controls;
using System.Windows.Media;
using System.Windows.Media.Animation;
using System.Windows.Shapes;
using Path = System.Windows.Shapes.Path;

namespace OrbitDrive.Desktop.Controls;

/// <summary>
/// The pairing success picture: a PC and a phone joined by the same orbit line as the website and the web app (apps/web PairedConnect). The line draws, a dot
/// travels along it, and a tick draws beside the phone. Call <see cref="Play"/> when a new device appears; with Windows animation effects off it shows the
/// finished picture at once. Decorative: the text beside it says what happened.
/// </summary>
public sealed class OrbitLink : UserControl
{
    private const string OrbitPath = "M45 52C60 -8 160 -8 174 58";
    private const double LineWidth = 2.5, CheckWidth = 3;

    private readonly Path _line = new() { StrokeThickness = LineWidth, StrokeStartLineCap = PenLineCap.Round, StrokeEndLineCap = PenLineCap.Round, StrokeDashCap = PenLineCap.Round };
    private readonly Path _check = new() { StrokeThickness = CheckWidth, StrokeStartLineCap = PenLineCap.Round, StrokeEndLineCap = PenLineCap.Round, StrokeLineJoin = PenLineJoin.Round, StrokeDashCap = PenLineCap.Round };
    private readonly Path _dot = new() { Data = new EllipseGeometry(new Point(0, 0), 4.5, 4.5), Opacity = 0 };
    private readonly MatrixTransform _dotMove = new();
    private readonly PathGeometry _orbit = PathGeometry.CreateFromGeometry(Geometry.Parse(OrbitPath));
    private readonly double _lineLength, _checkLength;

    public OrbitLink()
    {
        IsTabStop = false; Focusable = false; IsHitTestVisible = false;
        Width = 220; Height = 110;

        var canvas = new Canvas { Width = 220, Height = 110 };
        canvas.Children.Add(Body(new Rectangle { Width = 72, Height = 50, RadiusX = 6, RadiusY = 6 }, 10, 26));
        canvas.Children.Add(Body(new Path { Data = Geometry.Parse("M46 76v10M30 86h32") }, 0, 0));
        canvas.Children.Add(Body(new Rectangle { Width = 46, Height = 84, RadiusX = 10, RadiusY = 10 }, 150, 14));
        canvas.Children.Add(Body(new Path { Data = Geometry.Parse("M165 89h16") }, 0, 0));

        var ghost = new Path { Data = Geometry.Parse(OrbitPath), StrokeThickness = 1.5, Opacity = 0.55, StrokeDashCap = PenLineCap.Round, StrokeDashArray = new DoubleCollection { 0.05, 4.6 } };
        ghost.SetResourceReference(Shape.StrokeProperty, "Brand.Accent");
        canvas.Children.Add(ghost);

        _line.Data = Geometry.Parse(OrbitPath);
        _check.Data = Geometry.Parse("M162 58l7 7 14-15");
        _line.SetResourceReference(Shape.StrokeProperty, "Brand.Accent");
        _check.SetResourceReference(Shape.StrokeProperty, "Brand.Accent");
        _dot.SetResourceReference(Shape.FillProperty, "Brand.Ink");
        _dot.RenderTransform = _dotMove;
        canvas.Children.Add(_line);
        canvas.Children.Add(_check);
        canvas.Children.Add(_dot);
        Content = new Viewbox { Stretch = Stretch.Uniform, Child = canvas };

        _lineLength = Length(_orbit);
        _checkLength = 7 * Math.Sqrt(2) + Math.Sqrt(14 * 14 + 15 * 15);
        Draw(_line, _lineLength, LineWidth, 0);
        Draw(_check, _checkLength, CheckWidth, 0);
    }

    private static Shape Body(Shape shape, double x, double y)
    {
        shape.StrokeThickness = 2; shape.StrokeLineJoin = PenLineJoin.Round; shape.StrokeStartLineCap = PenLineCap.Round; shape.StrokeEndLineCap = PenLineCap.Round;
        shape.SetResourceReference(Shape.StrokeProperty, "Brand.Ink");
        Canvas.SetLeft(shape, x); Canvas.SetTop(shape, y);
        return shape;
    }

    // Approximate length of a path by walking its flattened outline; used to size the dash that "draws" the line.
    private static double Length(PathGeometry geometry)
    {
        var flat = geometry.GetFlattenedPathGeometry();
        double total = 0;
        foreach (var figure in flat.Figures)
        {
            var from = figure.StartPoint;
            foreach (var segment in figure.Segments.OfType<PolyLineSegment>())
                foreach (var to in segment.Points) { total += (to - from).Length; from = to; }
        }
        return total;
    }

    // Dash lengths are measured in stroke widths, so a dash as long as the path with an offset of the same length hides it, and offset 0 shows all of it.
    private static void Draw(Path path, double length, double thickness, double shown)
    {
        var units = length / thickness + 1;
        path.StrokeDashArray = new DoubleCollection { units, units };
        path.BeginAnimation(Shape.StrokeDashOffsetProperty, null);
        path.StrokeDashOffset = units * (1 - shown);
    }

    /// <summary>Shows the finished picture at once (no motion).</summary>
    public void ShowFinal()
    {
        _dot.BeginAnimation(OpacityProperty, null);
        _dotMove.BeginAnimation(MatrixTransform.MatrixProperty, null);
        _dot.Opacity = 0;
        Draw(_line, _lineLength, LineWidth, 1);
        Draw(_check, _checkLength, CheckWidth, 1);
    }

    /// <summary>Plays the link: the line draws, a dot travels along it, then the tick draws. Shows the finished picture instead when animation effects are off.</summary>
    public void Play()
    {
        if (!Motion.Enabled) { ShowFinal(); return; }
        var ease = new CubicEase { EasingMode = EasingMode.EaseInOut };
        var travel = TimeSpan.FromSeconds(1.1);
        Draw(_line, _lineLength, LineWidth, 0);
        Draw(_check, _checkLength, CheckWidth, 0);
        var lineUnits = _lineLength / LineWidth + 1;
        _line.BeginAnimation(Shape.StrokeDashOffsetProperty, new DoubleAnimation(lineUnits, 0, travel) { EasingFunction = ease, FillBehavior = FillBehavior.HoldEnd });
        _dotMove.BeginAnimation(MatrixTransform.MatrixProperty, new MatrixAnimationUsingPath { PathGeometry = _orbit, Duration = travel, FillBehavior = FillBehavior.HoldEnd });
        _dot.BeginAnimation(OpacityProperty, new DoubleAnimationUsingKeyFrames
        {
            KeyFrames =
            {
                new DiscreteDoubleKeyFrame(1, KeyTime.FromPercent(0)),
                new DiscreteDoubleKeyFrame(1, KeyTime.FromPercent(0.85)),
                new LinearDoubleKeyFrame(0, KeyTime.FromPercent(1)),
            },
            Duration = travel,
            FillBehavior = FillBehavior.HoldEnd,
        });
        var checkUnits = _checkLength / CheckWidth + 1;
        _check.BeginAnimation(Shape.StrokeDashOffsetProperty, new DoubleAnimation(checkUnits, 0, TimeSpan.FromSeconds(0.35)) { BeginTime = TimeSpan.FromSeconds(1.0), FillBehavior = FillBehavior.HoldEnd });
    }

    /// <summary>No automation peer: this is decoration, so screen readers and UI Automation skip it. The status text beside it is what they read.</summary>
    protected override AutomationPeer? OnCreateAutomationPeer() => null;
}
