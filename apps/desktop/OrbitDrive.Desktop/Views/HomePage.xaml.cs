using System.Globalization;
using System.Windows;
using System.Windows.Controls;
using System.Windows.Data;

namespace OrbitDrive.Desktop.Views;

/// <summary>Home. All behaviour is in <see cref="ViewModels.HomePageViewModel"/>; this is only the view.</summary>
public partial class HomePage : UserControl
{
    public HomePage()
    {
        InitializeComponent();
        // A state change (for example Sharing is on to Sharing is paused) eases the headline in instead of snapping. No motion when Windows animation effects are off.
        DataContextChanged += (_, e) =>
        {
            if (e.OldValue is System.ComponentModel.INotifyPropertyChanged old) old.PropertyChanged -= OnModelChanged;
            if (e.NewValue is System.ComponentModel.INotifyPropertyChanged now) now.PropertyChanged += OnModelChanged;
        };
        Unloaded += (_, _) => { if (DataContext is System.ComponentModel.INotifyPropertyChanged model) model.PropertyChanged -= OnModelChanged; };
    }

    private void OnModelChanged(object? sender, System.ComponentModel.PropertyChangedEventArgs e)
    {
        if (e.PropertyName != "Headline" || !Motion.Enabled || !IsLoaded) return;
        HeroText.BeginAnimation(OpacityProperty, new System.Windows.Media.Animation.DoubleAnimation(0.3, 1, TimeSpan.FromMilliseconds(250)));
    }
}

/// <summary>Shows an element while a flag is false (for example the step number until the step is done).</summary>
public sealed class InvertedBoolToVisibility : IValueConverter
{
    public object Convert(object value, Type targetType, object parameter, CultureInfo culture) => value is true ? Visibility.Collapsed : Visibility.Visible;
    public object ConvertBack(object value, Type targetType, object parameter, CultureInfo culture) => throw new NotSupportedException();
}
