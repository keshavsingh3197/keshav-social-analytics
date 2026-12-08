using System.Text.RegularExpressions;
using SocialAnalytics.Api.Models;

namespace SocialAnalytics.Api.Services;

/// <summary>
/// Audits any YouTube channel against the 15 critical YouTube Studio settings that govern
/// initial distribution, visitor-to-subscriber conversion, and channel security, while
/// debunking 5 viral setting myths that waste creator time.
/// Uses live fetched channel metadata (recent views, titles, descriptions, handle, country,
/// subscriber-to-view velocity) to personalize every recommendation.
/// </summary>
public static partial class YouTubeStudioSettingsAuditor
{
    public static YouTubeStudioSettingsAudit? Build(
        ChannelMetrics? ch,
        SocialPlatform platform,
        int videosAnalyzed,
        double avgViewsPerVideo,
        int videosWithLinks,
        int avgTitleLength)
    {
        if (platform != SocialPlatform.YouTube)
            return null;

        var channelName = string.IsNullOrWhiteSpace(ch?.ChannelName)
            ? (string.IsNullOrWhiteSpace(ch?.ChannelHandle) ? "Your YouTube channel" : ch!.ChannelHandle)
            : ch!.ChannelName;
        var handle = (ch?.ChannelHandle ?? string.Empty).Trim();
        var desc = (ch?.ChannelDescription ?? string.Empty).Trim();
        var country = (ch?.CountryCode ?? string.Empty).Trim();
        var subs = ch?.FollowersOrSubscribers ?? 0;
        var totalUploads = Math.Max(ch?.VideosOrPostsCount ?? 0, videosAnalyzed);
        var views30d = ch?.TotalViewsLast30Days ?? 0;
        var niche = string.IsNullOrWhiteSpace(ch?.Niche) ? "General" : ch!.Niche;

        var recent = ch?.RecentVideos ?? [];
        var hindiDetected = DetectHindiOrHinglish(recent, channelName, desc);
        var langHint = hindiDetected ? "Hindi" : "English";
        var stuckLowViews = videosAnalyzed >= 3 && avgViewsPerVideo > 0 && avgViewsPerVideo < 150;
        var lowSubVelocity = subs >= 50 && views30d > 0 && ((double)views30d / subs) < 0.35;
        var linkRatio = videosAnalyzed > 0 ? (double)videosWithLinks / videosAnalyzed : 0.0;
        var hasCustomHandle = !string.IsNullOrWhiteSpace(handle)
            && handle.StartsWith('@')
            && !handle.StartsWith("@user-", StringComparison.OrdinalIgnoreCase)
            && !handle.StartsWith("@UC", StringComparison.OrdinalIgnoreCase);
        var isKidsNiche = niche.Contains("kid", StringComparison.OrdinalIgnoreCase)
            || niche.Contains("nursery", StringComparison.OrdinalIgnoreCase)
            || niche.Contains("rhyme", StringComparison.OrdinalIgnoreCase);

        var items = new List<StudioSettingCheckItem>
        {
            // ACT 1: ALGORITHM & DISTRIBUTION SIGNALS (Settings 1-9)
            new()
            {
                Number = 1,
                Id = "setting-01-made-for-kids",
                Act = "Algorithm",
                StudioPath = "Settings › Channel › Advanced settings",
                Title = "Made for Kids Audience Flag",
                Verdict = stuckLowViews && !isKidsNiche ? "fix" : "verify",
                Severity = "High",
                ChannelEvidence = stuckLowViews && !isKidsNiche
                    ? $"{channelName} averages {avgViewsPerVideo:N0} views across {videosAnalyzed} recent videos in '{niche}'. Accidentally setting 'Made for Kids = Yes' silently disables comments, notification bell, end screens, and playlist saves."
                    : $"Channel niche detected as '{niche}'. Verify 'No, set this channel as not made for kids' unless content is genuinely made for children (COPPA).",
                FixRecommendation = isKidsNiche
                    ? "Keep 'Yes, set this channel as made for kids' honestly selected to stay COPPA compliant."
                    : "Select 'No, set this channel as not made for kids' and click Save so comments, bell notifications, info cards, and end screens stay enabled.",
                Steps =
                [
                    "Open YouTube Studio › Settings › Channel › Advanced settings.",
                    "Under Audience, choose 'No, set this channel as not made for kids' (for Education, Tech, Vlogs, Finance, Creator channels).",
                    "Click Save and double-check your latest 5 uploads."
                ]
            },
            new()
            {
                Number = 2,
                Id = "setting-02-feature-eligibility",
                Act = "Algorithm",
                StudioPath = "Settings › Channel › Feature eligibility",
                Title = "Feature Eligibility (Intermediate & Advanced Tiers)",
                Verdict = subs < 1000 && stuckLowViews ? "fix" : "verify",
                Severity = "High",
                ChannelEvidence = subs < 1000
                    ? $"Growing channel ({subs:N0} subscribers): unlocking Intermediate (phone verify) and Advanced (ID / video / channel history) early prevents custom thumbnail blocks and monetization delays."
                    : $"{channelName} has {subs:N0} subscribers — confirm all 3 tiers (Standard, Intermediate, Advanced) show green 'Enabled'.",
                FixRecommendation = "Verify phone number for custom thumbnails, 15m+ uploads, and live streaming; complete 30-sec video/ID check for Advanced Features now.",
                Steps =
                [
                    "Open Settings › Channel › Feature eligibility.",
                    "Enable Intermediate features via phone number verification (unlocks Custom Thumbnails).",
                    "Complete Video Verification or ID Verification for Advanced features before applying to YPP."
                ]
            },
            new()
            {
                Number = 3,
                Id = "setting-03-notify-subscribers",
                Act = "Algorithm",
                StudioPath = "Upload Video › Details › Show more",
                Title = "Publish to Subscriptions Feed & Notify Subscribers",
                Verdict = lowSubVelocity ? "fix" : "verify",
                Severity = "High",
                ChannelEvidence = lowSubVelocity
                    ? $"30-day views ({views30d:N0}) are under 35% of your {subs:N0} subscribers — never follow the viral myth to uncheck subscriber notifications."
                    : "Your subscribers are your warmest first-hour audience; initial click & watch-time velocity tells YouTube whether to expand impressions.",
                FixRecommendation = "ALWAYS keep 'Publish to subscriptions feed and notify subscribers' CHECKED on every upload.",
                Steps =
                [
                    "During video upload, expand 'Show more' at the bottom of Details.",
                    "Confirm 'Publish to subscriptions feed and notify subscribers' stays ticked.",
                    "Schedule uploads during your audience's active evening/peak window for maximum first-hour velocity."
                ]
            },
            new()
            {
                Number = 4,
                Id = "setting-04-country-residence",
                Act = "Algorithm",
                StudioPath = "Settings › Channel › Basic info",
                Title = "Country of Residence (Avoid the USA Myth)",
                Verdict = string.IsNullOrWhiteSpace(country) ? "fix" : "good",
                Severity = "Medium",
                ChannelEvidence = string.IsNullOrWhiteSpace(country)
                    ? $"No public Country of Residence detected for {channelName}. Leaving it blank or faking USA breaks AdSense & tax verification without bringing US traffic."
                    : $"Public country metadata detected as '{country}'. Confirm this matches your actual legal residence for smooth AdSense & tax forms.",
                FixRecommendation = "Set Country of Residence to the country where you actually live (e.g., India) — reach is driven by language & content, never this dropdown.",
                Steps =
                [
                    "Go to Settings › Channel › Basic info.",
                    "Select your real Country of Residence (e.g. India) — never fake 'United States'.",
                    "Click Save to avoid future AdSense PIN and tax form holds."
                ]
            },
            new()
            {
                Number = 5,
                Id = "setting-05-category-language",
                Act = "Algorithm",
                StudioPath = "Settings › Upload defaults › Advanced settings",
                Title = "Upload Defaults: Category & Video Language",
                Verdict = videosAnalyzed > 0 ? "verify" : "fix",
                Severity = "High",
                ChannelEvidence = $"Detected primary title/content language hint: {langHint} (Niche: {niche}). Wrong Video Language causes YouTube to test your video on mismatched audiences and degrades auto-captions.",
                FixRecommendation = $"Lock Video Language to '{langHint}' and set a clear baseline Category (e.g., Education / Science & Technology / People & Blogs) in Upload Defaults.",
                Steps =
                [
                    "Open Settings › Upload defaults › Advanced settings.",
                    $"Set Video language to {langHint} and Title & description language to match your titles.",
                    "Pick the category closest to your niche (e.g. Education for tutorials/guides) and Save."
                ]
            },
            new()
            {
                Number = 6,
                Id = "setting-06-visibility-template",
                Act = "Algorithm",
                StudioPath = "Settings › Upload defaults › Basic info",
                Title = "Default Visibility (Unlisted) & Smart Description Template",
                Verdict = videosAnalyzed >= 2 && linkRatio < 0.5 ? "fix" : (videosAnalyzed >= 2 ? "good" : "verify"),
                Severity = "High",
                ChannelEvidence = videosAnalyzed >= 2
                    ? $"{videosWithLinks} of {videosAnalyzed} recent uploads include description links/CTA blocks ({(int)Math.Round(linkRatio * 100)}%)."
                    : "Set Default Visibility to Unlisted/Private and pre-fill your channel promise, chapters placeholder, playlists, and website links.",
                FixRecommendation = "Set default visibility to Unlisted (so unfinished videos never publish accidentally) and save a reusable Description Template with 3–4 clean links max.",
                Steps =
                [
                    "Open Settings › Upload defaults › Basic info.",
                    "Set Visibility dropdown to Unlisted (or Private) so HD checks & thumbnails finish before going live.",
                    "Paste a clean Description Template: 1-line value promise + Chapters (00:00...) + 2 playlist links + 1–2 hub links."
                ]
            },
            new()
            {
                Number = 7,
                Id = "setting-07-manual-review",
                Act = "Algorithm",
                StudioPath = "YouTube Studio › Video Details Review",
                Title = "Manual Pre-Publish Metadata Audit (No Blind Auto-Upload)",
                Verdict = avgTitleLength > 62 || (videosAnalyzed >= 2 && linkRatio == 0) ? "fix" : "verify",
                Severity = "Medium",
                ChannelEvidence = avgTitleLength > 62
                    ? $"Recent titles average {avgTitleLength} chars (truncating on mobile) — review every upload manually before switching Unlisted → Public."
                    : "Use AI & automation for drafting speed, but always inspect Title, Thumbnail, Language, Made for Kids, and End Screens yourself before publish.",
                FixRecommendation = "Run a 60-second manual checklist on every Unlisted upload before clicking Public or Schedule.",
                Steps =
                [
                    "Check Title length (<= 55–65 chars for crisp mobile framing) and custom Thumbnail readability.",
                    "Confirm Made for Kids = No, Video Language, Chapters, Tags, and End Screen cards are attached.",
                    "Wait for YouTube Copyright & Policy Checks green tick before publishing."
                ]
            },
            new()
            {
                Number = 8,
                Id = "setting-08-ai-disclosure",
                Act = "Algorithm",
                StudioPath = "Upload Video › Details › Altered content",
                Title = "Altered or Synthetic (AI) Content Disclosure",
                Verdict = "verify",
                Severity = "High",
                ChannelEvidence = "Many creators either panic-tick 'Yes' on normal videos or hide realistic deepfakes (risking forced labels/penalties).",
                FixRecommendation = "Select YES only for realistic AI people/cloned celebrity voices/altered real-world events. Select NO for AI scripts, captions, color grading, or clearly stylized animation.",
                Steps =
                [
                    "During upload, scroll to 'Altered content'.",
                    "Tick Yes ONLY if viewers could mistake a realistic synthetic person/voice/event for real footage.",
                    "Leave No for normal AI productivity assistance (scripts, captions, B-roll graphics, stylized cartoons)."
                ]
            },
            new()
            {
                Number = 9,
                Id = "setting-09-auto-dubbing",
                Act = "Algorithm",
                StudioPath = "Settings › Channel › Advanced settings",
                Title = "Automatic Dubbing Quality Control",
                Verdict = hindiDetected ? "fix" : "verify",
                Severity = "Medium",
                ChannelEvidence = hindiDetected
                    ? $"Hindi/Hinglish content detected on {channelName} — robotic auto-dubbing can distort Hinglish idioms, tone, and brand personality."
                    : "Check whether Automatic Dubbing is auto-publishing unreviewed tracks on your uploads.",
                FixRecommendation = hindiDetected
                    ? "Turn OFF Automatic Dubbing for Hindi-first audiences, or enable 'Manually review dubs before publishing' so nothing launches unverified."
                    : "Enable manual review before publishing auto-dubbed audio tracks so mistranslations don't hurt retention.",
                Steps =
                [
                    "Open Settings › Channel › Advanced settings and scroll to Automatic dubbing.",
                    "For Hindi-only audiences, toggle it OFF; if targeting global audiences, turn ON manual pre-publish review."
                ]
            },

            // ACT 2: VISITOR-TO-SUBSCRIBER CONVERSION (Settings 10-14)
            new()
            {
                Number = 10,
                Id = "setting-10-playlists",
                Act = "Conversion",
                StudioPath = "YouTube Studio › Content › Playlists",
                Title = "Topic-Based Playlists (Session Watch-Time Engine)",
                Verdict = totalUploads >= 8 ? "verify" : "fix",
                Severity = "Medium",
                ChannelEvidence = totalUploads >= 8
                    ? $"{channelName} has {totalUploads:N0} uploads — grouping videos into 3–5 tight topic playlists tells YouTube your exact niche and sparks binge sessions."
                    : $"Early catalog ({totalUploads} uploads): create 2–3 core topic playlists now so viewers auto-play your next video immediately.",
                FixRecommendation = "Group uploads by clear viewer goal (e.g., Beginners Guide, Deep Dives, Shorts Highlights) and link top playlists in every video description & end screen.",
                Steps =
                [
                    "Open Content › Playlists › New playlist.",
                    "Create 3–4 focused playlists matching your main sub-topics in '" + niche + "'.",
                    "Order videos from best hook/highest retention first to lift session watch time."
                ]
            },
            new()
            {
                Number = 11,
                Id = "setting-11-keywords-about",
                Act = "Conversion",
                StudioPath = "Settings › Channel › Basic info + Customization › Profile",
                Title = "Channel Keywords (Zero Competitor Spam) & 2-Second About Bio",
                Verdict = desc.Length < 45 ? "fix" : "good",
                Severity = "High",
                ChannelEvidence = desc.Length < 45
                    ? $"Channel About description is {(desc.Length == 0 ? "missing/empty" : $"very short ({desc.Length} chars)")}. First-time visitors decide within 2 seconds whether to subscribe."
                    : $"Channel About bio present ({desc.Length} chars). Make sure Channel Keywords contain only your real niche topics — NEVER big creator names.",
                FixRecommendation = "Add 8–12 authentic niche keywords (never competitor names — spam policy violation) and write a human 2-second About bio explaining who it's for, what they learn, and upload cadence.",
                Steps =
                [
                    "Open Settings › Channel › Basic info › Keywords: add 8–12 genuine niche terms only (remove any big creator names).",
                    "Open Customization › Profile › Description: write 2–3 friendly lines answering Who, What value, and Upload schedule."
                ]
            },
            new()
            {
                Number = 12,
                Id = "setting-12-layout-foryou",
                Act = "Conversion",
                StudioPath = "Customization › Home tab › Layout",
                Title = "Homepage Layout & Personalized 'For You' Shelf",
                Verdict = "verify",
                Severity = "Medium",
                ChannelEvidence = "First-time visitors clicking from a video decide to subscribe in 3 seconds based on what appears above the fold on your channel homepage.",
                FixRecommendation = "Enable the 'For You' section at the very top, followed by Latest Videos, Popular Videos, and Curated Topic Playlists (remove empty/old playlists).",
                Steps =
                [
                    "Open Customization › Home tab.",
                    "Turn ON the 'For You' personalized recommendations shelf at #1.",
                    "Stack: (1) For You → (2) Latest Videos → (3) Popular Videos → (4) Best Topic Playlists."
                ]
            },
            new()
            {
                Number = 13,
                Id = "setting-13-name-handle",
                Act = "Conversion",
                StudioPath = "Customization › Profile › Name & Handle",
                Title = "Channel Name & @Handle Brand Consistency",
                Verdict = hasCustomHandle ? "good" : "fix",
                Severity = "Medium",
                ChannelEvidence = hasCustomHandle
                    ? $"Clean custom handle detected ({handle}). Avoid frequent renames — renaming weakens brand recall and immediately strips YouTube Verification Badges."
                    : $"Handle '{(string.IsNullOrWhiteSpace(handle) ? "unset" : handle)}' looks generic or auto-generated. Claim a clean, memorable @handle once and stick to it.",
                FixRecommendation = hasCustomHandle
                    ? "Keep your channel name and @handle consistent so returning viewers recognize you instantly in browse feeds."
                    : "Claim a short, pronounceable @handle matching your brand name in Customization › Profile and avoid changing it repeatedly.",
                Steps =
                [
                    "Open Customization › Profile › Name & Handle.",
                    "Lock one clean, niche-memorable Name and @handle (avoid monthly renames)."
                ]
            },
            new()
            {
                Number = 14,
                Id = "setting-14-community-pinned",
                Act = "Conversion",
                StudioPath = "Settings › Community › Automated filters",
                Title = "Comment Filters (Block Links) + Pinned Question Comment",
                Verdict = "verify",
                Severity = "Medium",
                ChannelEvidence = $"Scam giveaway links hurt viewer trust, while pinning a specific question on every {channelName} video can 2x–3x comments and generate free next-video ideas.",
                FixRecommendation = "Turn ON 'Block links' + blocked spam words in Community settings, and pin an engaging viewer question (not just 'Please Subscribe') on every upload.",
                Steps =
                [
                    "Open Settings › Community › Automated filters.",
                    "Add spam/abuse/sub4sub words to Blocked words and tick 'Block links' ON.",
                    "After publishing any video, post and PIN a specific question inviting viewers to reply."
                ]
            },

            // ACT 3: ANTI-HACK SECURITY (Setting 15)
            new()
            {
                Number = 15,
                Id = "setting-15-security-permissions",
                Act = "Security",
                StudioPath = "Settings › Permissions + Google 2-Step Verification",
                Title = "2-Step Verification & Role Permissions (Anti-Hack Shield)",
                Verdict = "verify",
                Severity = "Security",
                ChannelEvidence = "Fake brand sponsorship emails containing .ZIP/.PDF/.EXE payloads are the #1 cause of overnight YouTube channel hijacks.",
                FixRecommendation = "Enable Google 2-Step Verification (Authenticator/Passkey — mandatory for YPP) and NEVER share your password; invite editors/managers via Studio Permissions.",
                Steps =
                [
                    "Enable 2-Step Verification (Authenticator App or Passkey) on your Google Account today.",
                    "For editors/managers, go to Studio › Settings › Permissions › Invite and assign Editor/Manager role (revocable in 1 click).",
                    "Never open unknown .EXE, .SCR, or password-protected .ZIP attachments from 'brand sponsor' emails."
                ]
            }
        };

        var autoGood = items.Count(i => i.Verdict == "good");
        var autoFix = items.Count(i => i.Verdict == "fix");
        var verifyCount = items.Count(i => i.Verdict == "verify");
        // Baseline score out of 15 reflects verified-good items plus neutral-unchecked baseline minus detected fixes
        var scoreOutOf15 = Math.Clamp(15 - autoFix - (verifyCount / 2), 1, 15);

        var summaryNote = stuckLowViews
            ? $"⚠️ Low-View Trap signal detected on {channelName} (avg {avgViewsPerVideo:N0} views across {videosAnalyzed} uploads). {autoFix} high-priority Studio setting fixes flagged below — fix these 15 settings & ignore the 5 myths!"
            : autoFix > 0
                ? $"Audited {channelName} ({langHint} · {niche}): spotted {autoFix} setting fix(es), {autoGood} healthy signal(s), and {verifyCount} Studio checks to verify directly inside YouTube Studio."
                : $"{channelName} public signals look clean ({autoGood} confirmed good). Tick through the {verifyCount} private YouTube Studio checks below to reach 15/15!";

        return new YouTubeStudioSettingsAudit
        {
            ScoreOutOf15 = scoreOutOf15,
            AutoFixCount = autoFix,
            AutoGoodCount = autoGood,
            VerifyCount = verifyCount,
            StuckInLowViewTrap = stuckLowViews,
            DetectedLanguageHint = langHint,
            SummaryNote = summaryNote,
            Settings = items,
            FakeTips =
            [
                new() { Number = 1, Myth = "Set Country = USA to get USA views & higher RPM", Reality = "FALSE — Country only controls AdSense/tax rules; faking USA breaks payouts without adding US traffic." },
                new() { Number = 2, Myth = "Stuff huge YouTubers' names into Channel Keywords", Reality = "RISKY — Violates YouTube's misleading metadata & spam policy with zero reach benefit." },
                new() { Number = 3, Myth = "Hide Like counts so viewers don't leave early", Reality = "MYTH — Zero algorithmic boost and lowers social proof & viewer trust." },
                new() { Number = 4, Myth = "Wait 7 days after creating a channel to 'warm up' the algorithm", Reality = "MYTH — No warmup rule exists; start publishing quality videos from Day 1." },
                new() { Number = 5, Myth = "Rename your .MP4 filename with keywords to boost SEO", Reality = "MYTH — Ranking comes from compelling ideas, high-CTR titles/thumbnails, and watch-time retention — not local filenames." }
            ]
        };
    }

    private static bool DetectHindiOrHinglish(List<RecentVideoItem> recent, string channelName, string desc)
    {
        var combined = string.Join(" ", recent.Take(10).Select(v => v.Title)) + " " + channelName + " " + desc;
        if (DevanagariRegex().IsMatch(combined))
            return true;
        return HinglishRegex().IsMatch(combined);
    }

    [GeneratedRegex(@"[\u0900-\u097F]")]
    private static partial Regex DevanagariRegex();

    [GeneratedRegex(@"\b(kaise|badhaye|karen|kare|hindi|aaj|panchang|bhakti|settings?\s+badlo|views\s+kaise|paisa|seekho|sikhaye)\b", RegexOptions.IgnoreCase)]
    private static partial Regex HinglishRegex();
}
