using System.Globalization;
using System.Windows.Data;

namespace OrbitDrive.Desktop.Views;

/// <summary>
/// The history lists give each row's detail as "when · what" (for example "Today 14:05 · 2 files"). This splits that one string so the time can sit in its own
/// column and the rest under the title. View only: the text is unchanged and nothing is added or dropped. ConverterParameter "when" returns the time, "rest" the rest.
/// </summary>
public sealed class WhenPartConverter : IValueConverter
{
    private const string Separator = " · ";

    public object Convert(object value, Type targetType, object parameter, CultureInfo culture)
    {
        var text = value as string ?? "";
        var cut = text.IndexOf(Separator, StringComparison.Ordinal);
        var when = cut < 0 ? text : text[..cut];
        var rest = cut < 0 ? "" : text[(cut + Separator.Length)..];
        return string.Equals(parameter as string, "when", StringComparison.Ordinal) ? when : rest;
    }

    public object ConvertBack(object value, Type targetType, object parameter, CultureInfo culture) => throw new NotSupportedException();
}
