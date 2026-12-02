using System.Collections.Specialized;
using System.ComponentModel;
using System.Windows.Controls;
using System.Windows.Documents;
using System.Windows.Threading;
using OrbitDrive.Desktop.ViewModels;

namespace OrbitDrive.Desktop.Views;

/// <summary>
/// Devices. Behaviour is in <see cref="DevicesPageViewModel"/>; this view only (1) shows the pairing code in groups, and (2) shows the "Device paired" moment
/// when a device that was not in the list appears while a pairing or approval was open. It reads the view model and changes nothing in it.
/// </summary>
public partial class DevicesPage : UserControl
{
    private readonly HashSet<string> _known = [];
    private readonly DispatcherTimer _hide = new() { Interval = TimeSpan.FromSeconds(6) };
    private bool _armed;
    private DevicesPageViewModel? _model;

    public DevicesPage()
    {
        InitializeComponent();
        _hide.Tick += (_, _) => { _hide.Stop(); SuccessPanel.Visibility = System.Windows.Visibility.Collapsed; };
        DataContextChanged += (_, _) => Attach(DataContext as DevicesPageViewModel);
        Unloaded += (_, _) => { _hide.Stop(); Attach(null); };
    }

    private void Attach(DevicesPageViewModel? model)
    {
        if (_model is not null) { _model.PropertyChanged -= OnModelChanged; _model.Devices.CollectionChanged -= OnDevicesChanged; }
        _model = model;
        if (model is null) return;
        foreach (var device in model.Devices) _known.Add(device.Id);
        _armed = model.HasPairing || model.ShowApproval;
        BuildCode(model.PairCode);
        model.PropertyChanged += OnModelChanged;
        model.Devices.CollectionChanged += OnDevicesChanged;
    }

    private void OnModelChanged(object? sender, PropertyChangedEventArgs e)
    {
        if (_model is null) return;
        if (e.PropertyName == nameof(DevicesPageViewModel.PairCode)) BuildCode(_model.PairCode);
        if (e.PropertyName is nameof(DevicesPageViewModel.HasPairing) or nameof(DevicesPageViewModel.ShowApproval) && (_model.HasPairing || _model.ShowApproval)) _armed = true;
    }

    private void OnDevicesChanged(object? sender, NotifyCollectionChangedEventArgs e)
    {
        if (e.NewItems is null) return;
        var fresh = false;
        foreach (DeviceItem device in e.NewItems) if (_known.Add(device.Id)) fresh = true;
        if (!fresh || !_armed) return;
        _armed = false;
        SuccessPanel.Visibility = System.Windows.Visibility.Visible;
        SuccessLink.Play();
        _hide.Stop(); _hide.Start();
    }

    // The code reads as 3 + 3 and 5 + 5 characters with the dash kept (it is still the text a person types). The screen reader name is the plain code.
    private void BuildCode(string code)
    {
        CodeText.Inlines.Clear();
        if (code.Length == 0) return;
        var parts = code.Split('-');
        for (var p = 0; p < parts.Length; p++)
        {
            if (p > 0)
            {
                var dash = new Run("  -  ");
                dash.SetResourceReference(TextElement.ForegroundProperty, "Brand.Accent");
                CodeText.Inlines.Add(dash);
            }
            var part = parts[p];
            var size = part.Length % 4 == 0 ? 4 : part.Length % 3 == 0 ? 3 : part.Length % 5 == 0 ? 5 : Math.Max(part.Length, 1);
            for (var i = 0; i < part.Length; i += size)
            {
                if (i > 0) CodeText.Inlines.Add(new Run(" "));
                CodeText.Inlines.Add(new Run(part.Substring(i, Math.Min(size, part.Length - i))));
            }
        }
    }
}
