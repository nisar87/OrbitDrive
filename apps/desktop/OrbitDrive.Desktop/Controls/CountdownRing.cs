using System.Globalization;
using System.Text.RegularExpressions;
using System.Windows;
using System.Windows.Media;
using System.Windows.Media.Animation;

namespace OrbitDrive.Desktop.Controls;

/// <summary>
/// A ring that empties as the pairing code runs out. It is drawn from the expiry text the Devices page already shows ("Expires in 1:42"): the view model exposes
/// no expiry time, so the ring reads the seconds left from that text once a second and treats a code as lasting two minutes (the time the page says it lasts).
/// Purely visual and hidden from screen readers; the text beside it is what is announced. With Windows animation effects off it jumps instead of gliding.
/// </summary>
public sealed class CountdownRing : FrameworkElement
{
    private const double CodeSeconds = 120, Stroke = 4;
    private static readonly Regex Left = new(@"^Expires in (\d+):(\d\d)$", RegexOptions.CultureInvariant | RegexOptions.Compiled);

    public static readonly DependencyProperty ExpiryProperty = DependencyProperty.Register(nameof(Expiry), typeof(string), typeof(CountdownRing),
        new PropertyMetadata("", (d, e) => ((CountdownRing)d).OnExpiry((string?)e.NewValue ?? "")));
    public static readonly DependencyProperty FractionProperty = DependencyProperty.Register(nameof(Fraction), typeof(double), typeof(CountdownRing),
        new FrameworkPropertyMetadata(0.0, FrameworkPropertyMetadataOptions.AffectsRender));
    public static readonly DependencyProperty RingSizeProperty = DependencyProperty.Register(nameof(RingSize), typeof(double), typeof(CountdownRing),
        new FrameworkPropertyMetadata(48.0, FrameworkPropertyMetadataOptions.AffectsMeasure | FrameworkPropertyMetadataOptions.AffectsRender));

    /// <summary>The page's expiry text. Anything that is not "Expires in m:ss" draws an empty ring.</summary>
    public string Expiry { get => (string)GetValue(ExpiryProperty); set => SetValue(ExpiryProperty, value); }
    /// <summary>Time left as 0 to 1 (drawn).</summary>
    public double Fraction { get => (double)GetValue(FractionProperty); set => SetValue(FractionProperty, value); }
    public double RingSize { get => (double)GetValue(RingSizeProperty); set => SetValue(RingSizeProperty, value); }

    static CountdownRing()
    {
        FocusableProperty.OverrideMetadata(typeof(CountdownRing), new FrameworkPropertyMetadata(false));
        IsHitTestVisibleProperty.OverrideMetadata(typeof(CountdownRing), new UIPropertyMetadata(false));
    }

    private void OnExpiry(string text)
    {
        double target = 0;
        if (Left.Match(text) is { Success: true } m)
            target = Math.Clamp((int.Parse(m.Groups[1].Value, CultureInfo.InvariantCulture) * 60 + int.Parse(m.Groups[2].Value, CultureInfo.InvariantCulture)) / CodeSeconds, 0, 1);
        var current = Fraction;
        BeginAnimation(FractionProperty, null);
        if (IsLoaded && Motion.Enabled && target < current && current - target < 0.1)
            BeginAnimation(FractionProperty, new DoubleAnimation(current, target, TimeSpan.FromSeconds(1)) { FillBehavior = FillBehavior.HoldEnd });   // glide down one second
        else
            Fraction = target;
    }

    protected override Size MeasureOverride(Size availableSize) => new(RingSize, RingSize);

    protected override void OnRender(DrawingContext dc)
    {
        var size = RingSize;
        var radius = size / 2 - Stroke / 2;
        var centre = new Point(size / 2, size / 2);
        var track = new Pen(TryFindResource("Brand.Track") as Brush ?? Brushes.Gray, Stroke);
        dc.DrawEllipse(null, track, centre, radius, radius);
        var fraction = Math.Clamp(Fraction, 0, 1);
        if (fraction <= 0.001) return;
        // Time running out turns the ring to the caution colour (the text says the same in words).
        var brush = (fraction < 0.25 ? TryFindResource("SystemFillColorCautionBrush") : TryFindResource("Brand.Accent")) as Brush ?? Brushes.Gray;
        var pen = new Pen(brush, Stroke) { StartLineCap = PenLineCap.Round, EndLineCap = PenLineCap.Round };
        if (fraction >= 0.999) { dc.DrawEllipse(null, pen, centre, radius, radius); return; }
        var angle = fraction * 2 * Math.PI;
        var end = new Point(centre.X + radius * Math.Sin(angle), centre.Y - radius * Math.Cos(angle));
        var geometry = new StreamGeometry();
        using (var context = geometry.Open())
        {
            context.BeginFigure(new Point(centre.X, centre.Y - radius), false, false);
            context.ArcTo(end, new Size(radius, radius), 0, angle > Math.PI, SweepDirection.Clockwise, true, false);
        }
        geometry.Freeze();
        dc.DrawGeometry(null, pen, geometry);
    }
}
