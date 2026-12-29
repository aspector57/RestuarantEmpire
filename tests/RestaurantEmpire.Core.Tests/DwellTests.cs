using RestaurantEmpire.Core.Model;
using Xunit;

namespace RestaurantEmpire.Core.Tests
{
    public class DwellTests
    {
        [Theory]
        [InlineData(8, Tuning.DwellBreakfast)]
        [InlineData(13, Tuning.DwellLunch)]
        [InlineData(19, Tuning.DwellDinner)]
        [InlineData(0, Tuning.DwellLateNight)]
        public void HowLongATableIsHeldDependsOnTheMeal(int hour, int expected)
        {
            Assert.Equal(expected, Tuning.DwellFor(Dayparts.At(hour)));
        }
    }
}
