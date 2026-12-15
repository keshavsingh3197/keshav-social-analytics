using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.FileProviders;
using Microsoft.Extensions.Hosting;
using Microsoft.Extensions.Logging.Abstractions;
using SocialAnalytics.Api.Services;
using Xunit;

namespace SocialAnalytics.Api.Tests;

public sealed class CentralLocalizationTests : IDisposable
{
    private readonly string _tempDir = Path.Combine(Path.GetTempPath(), $"social-i18n-{Guid.NewGuid():N}");

    public CentralLocalizationTests() => Directory.CreateDirectory(_tempDir);

    public void Dispose()
    {
        if (Directory.Exists(_tempDir))
            Directory.Delete(_tempDir, recursive: true);
    }

    private sealed class TestHostEnv(string root) : IHostEnvironment
    {
        public string EnvironmentName { get; set; } = Environments.Development;
        public string ApplicationName { get; set; } = "SocialAnalytics.Api.Tests";
        public string ContentRootPath { get; set; } = root;
        public IFileProvider ContentRootFileProvider { get; set; } = new NullFileProvider();
    }

    [Fact]
    public async Task SocialLocalization_DefaultsToEnglish_AndServesBilingualBundles()
    {
        var cfg = new ConfigurationBuilder().Build();
        var store = new HybridDataStore(cfg, new TestHostEnv(_tempDir), NullLogger<HybridDataStore>.Instance);
        var service = new CentralLocalizationService(store, cfg, NullLogger<CentralLocalizationService>.Instance);

        var manifest = await service.GetManifestAsync();
        Assert.Equal("en", manifest.Policy.DefaultLocale);
        Assert.Equal("admin", manifest.Policy.ControlledBy);
        Assert.Contains("en", manifest.Policy.EnabledLocales);
        Assert.Contains("hi", manifest.Policy.EnabledLocales);

        var enBundle = await service.GetBundleAsync(null);
        Assert.Equal("en", enBundle.Locale);
        Assert.Equal("Social Channel Performance & Growth Hub", enBundle.Entries["social.hero.title"]);
        Assert.Contains("Seed Audience", enBundle.Entries["social.seedWarning.title"], StringComparison.OrdinalIgnoreCase);

        var hiBundle = await service.GetBundleAsync("hi");
        Assert.Equal("hi", hiBundle.Locale);
        Assert.Equal("सोशल चैनल प्रदर्शन और ग्रोथ हब", hiBundle.Entries["social.hero.title"]);
        Assert.Contains("सब्सक्राइबर", hiBundle.Entries["social.seedWarning.title"], StringComparison.Ordinal);
        Assert.DoesNotContain("Paid Subscribers", hiBundle.Entries["social.seedWarning.title"], StringComparison.OrdinalIgnoreCase);
    }

    [Fact]
    public void MergeBundleEntries_HindiBundle_NeverFallsBackToEnglishCatalogueText()
    {
        var central = new Dictionary<string, Dictionary<string, string>>(StringComparer.OrdinalIgnoreCase)
        {
            ["en"] = new(StringComparer.OrdinalIgnoreCase)
            {
                ["social.hero.title"] = "Central English Title",
                ["social.onlyInEnglish"] = "Only English text",
            },
            ["hi"] = new(StringComparer.OrdinalIgnoreCase)
            {
                ["social.nav.dashboard"] = "केंद्रीय डैशबोर्ड",
            },
        };

        var hi = CentralLocalizationService.MergeBundleEntries("hi", central, null);
        Assert.Equal("सोशल चैनल प्रदर्शन और ग्रोथ हब", hi["social.hero.title"]); // built-in Hindi, not central English
        Assert.Equal("केंद्रीय डैशबोर्ड", hi["social.nav.dashboard"]);            // central Hindi wins over built-in
        Assert.False(hi.ContainsKey("social.onlyInEnglish"));                    // English-only key is left to the SPA's Hindi fallback

        var en = CentralLocalizationService.MergeBundleEntries("en", central, null);
        Assert.Equal("Central English Title", en["social.hero.title"]);
        Assert.Equal("Only English text", en["social.onlyInEnglish"]);
    }

    [Fact]
    public void MergeBundleEntries_AppliesPerSiteOverridesForTheSameLocaleOnly()
    {
        var central = new Dictionary<string, Dictionary<string, string>>(StringComparer.OrdinalIgnoreCase);
        var overrides = new Dictionary<string, Dictionary<string, string>>(StringComparer.OrdinalIgnoreCase)
        {
            ["en"] = new(StringComparer.OrdinalIgnoreCase) { ["social.nav.admin"] = "Control Room" },
            ["hi"] = new(StringComparer.OrdinalIgnoreCase) { ["social.nav.admin"] = "नियंत्रण कक्ष" },
        };

        Assert.Equal("नियंत्रण कक्ष", CentralLocalizationService.MergeBundleEntries("hi", central, overrides)["social.nav.admin"]);
        Assert.Equal("Control Room", CentralLocalizationService.MergeBundleEntries("en", central, overrides)["social.nav.admin"]);
        Assert.Equal("एडमिन", CentralLocalizationService.MergeBundleEntries("hi", central, null)["social.nav.admin"]);
    }

    [Fact]
    public async Task SocialLocalization_PerSiteOverride_ForcesHindiLocale()
    {
        var cfg = new ConfigurationBuilder().Build();
        var store = new HybridDataStore(cfg, new TestHostEnv(_tempDir), NullLogger<HybridDataStore>.Instance);
        var service = new CentralLocalizationService(store, cfg, NullLogger<CentralLocalizationService>.Instance);

        var state = await service.UpdateLocalSettingsAsync(
            new UpdateSiteLocalizationRequest(
                OverrideCentralLocalization: true,
                DefaultLocale: "hi",
                EnabledLocales: ["hi"],
                AllowVisitorLanguageSwitch: false,
                ShowLanguagePicker: false,
                ForceLocale: true),
            "admin-user");

        Assert.Equal("site-override", state.EffectivePolicy.ControlledBy);
        Assert.Equal("hi", state.EffectivePolicy.DefaultLocale);
        Assert.True(state.EffectivePolicy.ForceLocale);

        var bundle = await service.GetBundleAsync("en");
        Assert.Equal("hi", bundle.Locale);
        Assert.Equal("सोशल चैनल प्रदर्शन और ग्रोथ हब", bundle.Entries["social.hero.title"]);
    }

    [Fact]
    public async Task TryLoadCentralEnvelopeFromMongoAsync_ReturnsNull_WhenUnconfigured()
    {
        var cfg = new ConfigurationBuilder().Build();
        var store = new HybridDataStore(cfg, new TestHostEnv(_tempDir), NullLogger<HybridDataStore>.Instance);
        var service = new CentralLocalizationService(store, cfg, NullLogger<CentralLocalizationService>.Instance);

        var envelope = await service.TryLoadCentralEnvelopeFromMongoAsync();
        Assert.Null(envelope);
    }
}
