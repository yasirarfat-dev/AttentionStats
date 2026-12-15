package com.attentionstats.qualification

import android.app.Activity
import android.app.Instrumentation
import android.os.Bundle
import org.attentionstats.analytics.main as verifyAnalytics
import org.attentionstats.reels.main as verifyReels

/**
 * On-device run of the pure analytics and encounter checks (screen-layout fixtures run on
 * the JVM with `:reels-core:verifyReels`). `adb shell am instrument -w <test package>/<this>`.
 */
class AnalyticsInstrumentation : Instrumentation() {
    private var focusLive = false
    private var focusExpiryLive = false
    private var focusStatus = false
    private var allowanceExpiryLive = false
    private var protectionMutationLive = false
    private var protectionRecoveryLive = false
    private var focusScenario: FocusVerification.Scenario? = null
    private var beta = false
    private var source: String? = null
    private var sourceSwipes = 5
    private var inspect: String? = null
    private var inspectPip = false
    private var feedTrial: String? = null
    private var feedReverse = false
    private var feedSamples = 90
    private var hudLive = false
    private var protection = false
    private var breakLive = false
    private var breakTimeLive = false
    private var breakAbsenceLive = false
    private var scheduleBoundary: String? = null
    private var scheduleLive = false
    private var scheduleSelective = false
    private var autoScrollSafety = false
    private var playbackProbe: String? = null
    private var disableBackup = false
    private var autoScrollLive = false
    private var autoScrollApp = "facebook"
    private var hiddenPlaybackProbe: String? = null
    private var autoScrollUseCurrent = false
    private var autoScrollControls = false
    private var pendingRestore = false
    private var reminderDismissal = false
    private var keyLossRecovery = false
    private var archiveCapacity = false
    private var archiveCleanup = false
    private var backupSnapshot = false
    private var restoreIngress = false
    private var protectionCredentials = false
    private var protectionRoutes = false
    private var protectionLifecycle = false
    private var protectionBiometric = false
    private var protectionLockUi = false
    private var protectionAuthorization = false
    private var protectionBiometricAuthorization = false
    private var historicalMigrations = false
    private var dailyBudget = false
    private var budgetCoverUi = false
    private var databaseDurability = false
    private var migrationRecovery = false
    private var databaseCrash: String? = null
    private var databaseCrashToken: String? = null
    private var archiveInterruption = false
    private var hudBehavior = false
    private var scheduleUi = false
    private var presetUi = false
    private var backupAdmission = false
    private var surfaceLifecycle = false
    private var surfaceSampling = false
    private var scheduleDraft = false
    private var autoScrollInterruption = false
    private var serviceRevocation = false
    private var sourceRevocation = false
    private var autoScrollRestart: String? = null
    private var autoScrollLock = false
    private var breakTiming = false
    private var widgets = false
    private var historyPage = false
    private var historyNavigation = false
    private var historyNavigationCleanup = false
    private var historyFailure = false
    private var historyStale = false
    private var numericAudit: String? = null
    private var progressTrace: String? = null
    private var progressTraceSamples = 150
    private var numericAuditRefresh = false
    private var numericAuditExpanded = false
    private var visualProgressAudit: String? = null
    private var informationUi: String? = null
    private var numericMediaProbe: String? = null
    private var autoScrollContinuous: String? = null
    private var autoScrollTransitions = 3
    private var autoScrollSeconds = 180
    private var autoScrollCacheAudit = false
    private var autoScrollServiceCacheAudit = false
    private var standaloneAdLive = false
    private var mixedAdsLive = false
    private var builtinScrollProbe: String? = null
    private var builtinScrollMenu = false
    override fun onCreate(arguments: Bundle?) {
        super.onCreate(arguments)
        builtinScrollProbe = arguments?.getString("builtinScrollProbe")?.takeIf { it in setOf("facebook", "instagram") }
        builtinScrollMenu = arguments?.getString("builtinScrollMenu") == "true"
        widgets = arguments?.getString("widgets") == "true"
        historyPage = arguments?.getString("historyPage") == "true"
        historyNavigation = arguments?.getString("historyNavigation") == "true"
        historyNavigationCleanup = arguments?.getString("historyNavigation") == "cleanup"
        historyFailure = arguments?.getString("historyFailure") in setOf("true", "stale")
        historyStale = arguments?.getString("historyFailure") == "stale"
        autoScrollLock = arguments?.getString("autoScrollLock") == "true"
        breakTiming = arguments?.getString("breakTiming") == "true"
        progressTrace = arguments?.getString("progressTrace")?.takeIf { org.attentionstats.reels.ReelApp.byKey(it) != null }
        progressTraceSamples = arguments?.getString("progressTraceSamples")?.toIntOrNull() ?: 150
        numericAudit = arguments?.getString("numericAudit")?.takeIf { org.attentionstats.reels.ReelApp.byKey(it) != null }
        numericAuditRefresh = arguments?.getString("numericAuditRefresh") == "true"
        numericAuditExpanded = arguments?.getString("numericAuditExpanded") == "true"
        visualProgressAudit = arguments?.getString("visualProgressAudit")?.takeIf { it in setOf("tiktok", "youtube") }
        informationUi = arguments?.getString("informationUi")?.takeIf { it in setOf("today", "insights", "settings", "protect", "native", "editors", "editor-keyboard", "editor-review", "editor-clock", "editor-group", "deletion", "tour", "today-layout", "today-count-only", "appearance-draft", "appearance-themes", "playback-details", "playback-consent", "counting-health", "protection-entry") }
        numericMediaProbe = arguments?.getString("numericMediaProbe")?.takeIf { org.attentionstats.reels.ReelApp.byKey(it) != null }
        autoScrollContinuous = arguments?.getString("autoScrollContinuous")?.takeIf { org.attentionstats.reels.ReelApp.byKey(it) != null }
        autoScrollTransitions = arguments?.getString("autoScrollTransitions")?.toIntOrNull()?.takeIf { it in 1..20 } ?: 3
        autoScrollSeconds = arguments?.getString("autoScrollSeconds")?.toIntOrNull()?.takeIf { it in 30..900 } ?: 180
        autoScrollCacheAudit = arguments?.getString("autoScrollCacheAudit") == "true"
        autoScrollServiceCacheAudit = arguments?.getString("autoScrollServiceCacheAudit") == "true"
        standaloneAdLive = arguments?.getString("standaloneAdLive") == "true"
        mixedAdsLive = arguments?.getString("mixedAdsLive") == "true"
        autoScrollInterruption = arguments?.getString("autoScrollInterruption") == "true"
        serviceRevocation = arguments?.getString("serviceRevocation") == "true"
        sourceRevocation = arguments?.getString("sourceRevocation") == "true"
        autoScrollRestart = arguments?.getString("autoScrollRestart")?.takeIf { it in setOf("prepare", "verify") }
        surfaceLifecycle = arguments?.getString("surfaceLifecycle") == "true"
        surfaceSampling = arguments?.getString("surfaceSampling") == "true"
        beta = arguments?.getString("beta") == "true"
        hudLive = arguments?.getString("hudLive") == "true"
        protection = arguments?.getString("protection") == "true"
        breakLive = arguments?.getString("breakLive") == "true"
        breakTimeLive = arguments?.getString("breakTimeLive") == "true"
        breakAbsenceLive = arguments?.getString("breakAbsenceLive") == "true"
        scheduleBoundary = arguments?.getString("scheduleBoundary")
        scheduleLive = arguments?.getString("scheduleLive") == "true"
        scheduleSelective = arguments?.getString("scheduleSelective") == "true"
        autoScrollSafety = arguments?.getString("autoScrollSafety") == "true"
        playbackProbe = arguments?.getString("playbackProbe")?.takeIf { org.attentionstats.reels.ReelApp.byKey(it) != null }
        disableBackup = arguments?.getString("disableBackup") == "true"
        autoScrollLive = arguments?.getString("autoScrollLive") == "true"
        autoScrollApp = arguments?.getString("autoScrollApp")?.takeIf { org.attentionstats.reels.ReelApp.byKey(it) != null } ?: "facebook"
        hiddenPlaybackProbe = arguments?.getString("hiddenPlaybackProbe")?.takeIf { org.attentionstats.reels.ReelApp.byKey(it) != null }
        autoScrollUseCurrent = arguments?.getString("autoScrollUseCurrent") == "true"
        autoScrollControls = arguments?.getString("autoScrollControls") == "true"
        pendingRestore = arguments?.getString("pendingRestore") == "true"
        reminderDismissal = arguments?.getString("reminderDismissal") == "true"
        keyLossRecovery = arguments?.getString("keyLossRecovery") == "true"
        archiveCapacity = arguments?.getString("archiveCapacity") == "true"
        archiveCleanup = arguments?.getString("archiveCleanup") == "true"
        backupSnapshot = arguments?.getString("backupSnapshot") == "true"
        restoreIngress = arguments?.getString("restoreIngress") == "true"
        protectionCredentials = arguments?.getString("protectionCredentials") == "true"
        protectionRoutes = arguments?.getString("protectionRoutes") == "true"
        protectionLifecycle = arguments?.getString("protectionLifecycle") == "true"
        protectionBiometric = arguments?.getString("protectionBiometric") == "true"
        protectionLockUi = arguments?.getString("protectionLockUi") == "true"
        protectionAuthorization = arguments?.getString("protectionAuthorization") == "true"
        protectionBiometricAuthorization = arguments?.getString("protectionBiometricAuthorization") == "true"
        historicalMigrations = arguments?.getString("historicalMigrations") == "true"
        dailyBudget = arguments?.getString("dailyBudget") == "true"
        budgetCoverUi = arguments?.getString("budgetCoverUi") == "true"
        databaseDurability = arguments?.getString("databaseDurability") == "true"
        migrationRecovery = arguments?.getString("migrationRecovery") == "true"
        databaseCrash = arguments?.getString("databaseCrash")
        databaseCrashToken = arguments?.getString("databaseCrashToken")
        archiveInterruption = arguments?.getString("archiveInterruption") == "true"
        hudBehavior = arguments?.getString("hudBehavior") == "true"
        scheduleUi = arguments?.getString("scheduleUi") == "true"
        presetUi = arguments?.getString("scheduleUi") == "presets"
        backupAdmission = arguments?.getString("backupAdmission") == "true"
        scheduleDraft = arguments?.getString("scheduleDraft") == "true"
        feedTrial = arguments?.getString("feedTrial")?.takeIf { it in setOf("instagram", "facebook") }
        feedReverse = arguments?.getString("feedReverse") == "true"
        feedSamples = arguments?.getString("feedSamples")?.toIntOrNull()?.takeIf { it in 10..90 } ?: 90
        source = arguments?.getString("source")?.takeIf { org.attentionstats.reels.ReelApp.byKey(it) != null }
        sourceSwipes = arguments?.getString("sourceSwipes")?.toIntOrNull()?.takeIf { it in 1..30 } ?: 5
        inspect = arguments?.getString("inspect")?.takeIf { it in setOf("own", "settings") || org.attentionstats.reels.ReelApp.byKey(it) != null }
        inspectPip = arguments?.getString("inspectPip") == "true"
        focusLive = arguments?.getString("focusLive") == "true"
        focusExpiryLive = arguments?.getString("focusExpiryLive") == "true"
        focusStatus = arguments?.getString("focusStatus") == "true"
        allowanceExpiryLive = arguments?.getString("allowanceExpiryLive") == "true"
        protectionMutationLive = arguments?.getString("protectionMutationLive") == "true"
        protectionRecoveryLive = arguments?.getString("protectionRecoveryLive") == "true"
        focusScenario = when (arguments?.getString("focus")) {
            "true" -> FocusVerification.Scenario.OWNER
            "boot" -> FocusVerification.Scenario.BOOT_RECOVERY
            "civil" -> FocusVerification.Scenario.CIVIL_TIME
            else -> null
        }
        start()
    }

    override fun onStart() {
        val result = Bundle()
        try {
            if (historyNavigationCleanup) {
                result.putString("stream", HistoryNavigationVerification.verifyCleanup(this))
                finish(Activity.RESULT_OK, result); return
            }
            if (historyNavigation) {
                result.putString("stream", HistoryNavigationVerification.run(this))
                finish(Activity.RESULT_OK, result); return
            }
            if (historyFailure) {
                result.putString("stream", HistoryFailureVerification.run(this, staleOnly = historyStale))
                finish(Activity.RESULT_OK, result); return
            }
            builtinScrollProbe?.let { source ->
                result.putString("stream", BuiltInReelsProbe.run(this, source, builtinScrollMenu))
                finish(Activity.RESULT_OK, result); return
            }
            informationUi?.let { mode ->
                result.putString("stream", when (mode) {
                    "today-layout" -> TodayLayoutVerification.run(this)
                    "today-count-only" -> TodayLayoutVerification.runCountOnly(this)
                    "appearance-draft" -> AppearanceDraftVerification.run(this)
                    "appearance-themes" -> AppearanceDraftVerification.run(this, themesOnly = true)
                    "playback-details" -> PlaybackDetailsVerification.run(this)
                    "playback-consent" -> PlaybackConsentVerification.run(this)
                    else -> InformationUiVerification.run(this, mode)
                })
                finish(Activity.RESULT_OK, result); return
            }
            autoScrollContinuous?.let { source ->
                result.putString("stream", LiveAutoScrollContinuousVerification.run(this, source, standaloneAdLive, mixedAdsLive,
                    autoScrollTransitions, autoScrollSeconds, autoScrollCacheAudit, autoScrollServiceCacheAudit))
                finish(Activity.RESULT_OK, result); return
            }
            numericMediaProbe?.let { source ->
                result.putString("stream", NumericMediaSessionProbe.run(this, source))
                finish(Activity.RESULT_OK, result); return
            }
            visualProgressAudit?.let { source ->
                result.putString("stream", VisualProgressAudit.run(this, source))
                finish(Activity.RESULT_OK, result); return
            }
            if (widgets) {
                result.putString("stream", "PASS: ${WidgetVerification.run(this)} widget projection/configuration/attached-host checks; synthetic host only, real widgets unchanged")
                finish(Activity.RESULT_OK, result); return
            }
            scheduleBoundary?.let {
                result.putString("stream", LiveScheduleVerification.run(this, boundary = it))
                finish(Activity.RESULT_OK, result); return
            }
            if (protectionMutationLive) {
                result.putString("stream", LiveScheduleVerification.run(this, mutationLive = true))
                finish(Activity.RESULT_OK, result); return
            }
            if (protectionRecoveryLive) {
                result.putString("stream", LiveScheduleVerification.run(this, recoveryAccess = true))
                finish(Activity.RESULT_OK, result)
                return
            }
            if (allowanceExpiryLive) {
                result.putString("stream", LiveScheduleVerification.run(this, allowanceExpiry = true))
                finish(Activity.RESULT_OK, result); return
            }
            if (focusStatus) {
                result.putString("stream", FocusExpiryLiveVerification.run(this, statusOnly = true))
                finish(Activity.RESULT_OK, result); return
            }
            if (focusExpiryLive) {
                result.putString("stream", FocusExpiryLiveVerification.run(this))
                finish(Activity.RESULT_OK, result); return
            }
            if (focusLive) {
                result.putString("stream", LiveScheduleVerification.run(this, focusOnly = true))
                finish(Activity.RESULT_OK, result); return
            }
            val focus = focusScenario
            if (focus != null) {
                val checks = FocusVerification.run(this, scenario = focus)
                val coverage = if (focus == FocusVerification.Scenario.CIVIL_TIME) "civil schedule" else "focus owner"
                result.putString("stream", "PASS: $checks isolated encrypted $coverage checks; real rules and history unchanged")
                finish(Activity.RESULT_OK, result); return
            }
            if (historyPage) {
                result.putString("stream", "PASS: ${HistoryPageVerification.run(this)} isolated retained-history aggregate/page checks; synthetic facts, user history unchanged")
                finish(Activity.RESULT_OK, result); return
            }
            if (breakTiming) {
                result.putString("stream", "PASS: ${BreakTimingVerification.run(this)} isolated diary break timing/reset checks; synthetic clocks, no real history/settings changes")
                finish(Activity.RESULT_OK, result); return
            }
            if (autoScrollLock) {
                result.putString("stream", "PASS: ${LiveAutoScrollLockVerification.run(this)} actual screen-off/wake safety checks; run stopped before wake, no credentials entered")
                finish(Activity.RESULT_OK, result); return
            }
            val restart = autoScrollRestart
            if (restart != null) {
                result.putString("stream", "PASS: ${LiveAutoScrollRestartVerification.run(this, restart)} process restart $restart checks; operator must pair prepare with app-only force-stop")
                finish(Activity.RESULT_OK, result); return
            }
            if (sourceRevocation) {
                result.putString("stream", "PASS: ${LiveSourceRevocationVerification.run(this)} actual source withdrawal/restoration checks; no source gestures")
                finish(Activity.RESULT_OK, result); return
            }
            if (serviceRevocation) {
                result.putString("stream", "PASS: ${LiveServiceRevocationVerification.run(this)} actual service revocation/reconnection checks; no source gestures")
                finish(Activity.RESULT_OK, result); return
            }
            val trace = progressTrace
            if (trace != null) {
                result.putString("stream", ProgressTraceProbe.run(this, trace, progressTraceSamples))
                finish(Activity.RESULT_OK, result); return
            }
            val audit = numericAudit
            if (audit != null) {
                result.putString("stream", NumericPlaybackAudit.run(this, audit, numericAuditRefresh, numericAuditExpanded))
                finish(Activity.RESULT_OK, result); return
            }
            if (autoScrollInterruption) {
                result.putString("stream", "PASS: ${LiveAutoScrollInterruptionVerification.run(this)} actual active-run shade interruption checks; no source gestures")
                finish(Activity.RESULT_OK, result); return
            }
            if (surfaceLifecycle) {
                result.putString("stream", "PASS: ${LiveSurfaceLifecycleVerification.run(this)} actual source/HUD shade-return checks; no source gestures")
                finish(Activity.RESULT_OK, result); return
            }
            if (surfaceSampling) {
                result.putString("stream", "PASS: ${SurfaceSamplingVerification.run(this)} isolated surface scheduling checks; no source or history changes")
                finish(Activity.RESULT_OK, result); return
            }
            if (scheduleDraft) {
                result.putString("stream", ScheduleDraftVerification.run(this))
                finish(Activity.RESULT_OK, result); return
            }
            if (backupAdmission) {
                result.putString("stream", "PASS: ${BackupAdmissionVerification.run(this)} isolated backup admission/delivery checks; no transport or real history changes")
                finish(Activity.RESULT_OK, result); return
            }
            if (disableBackup) {
                com.attentionstats.backup.SystemBackupState.configure(targetContext, false)
                check(!com.attentionstats.backup.SystemBackupState.enabled(targetContext))
                result.putString("stream", "PASS: operator-requested automatic backup off; no transfer requested")
                finish(Activity.RESULT_OK, result); return
            }
            if (autoScrollLive) {
                result.putString("stream", LiveAutoScrollVerification.run(this, autoScrollApp, autoScrollUseCurrent))
                finish(Activity.RESULT_OK, result); return
            }
            if (autoScrollControls) {
                result.putString("stream", "PASS: ${LiveAutoScrollControlsVerification.run(this)} actual HUD start/stop/waiting checks; no source gestures")
                finish(Activity.RESULT_OK, result); return
            }
            if (pendingRestore) {
                result.putString("stream", "PASS: ${PendingRestoreVerification.run(this)} isolated pending-restore AtomicFile checks; no transport")
                finish(Activity.RESULT_OK, result); return
            }
            if (reminderDismissal) {
                result.putString("stream", "PASS: ${ReminderDismissalVerification.run(this)} isolated reminder queue checks; no history or settings changes")
                finish(Activity.RESULT_OK, result); return
            }
            if (keyLossRecovery) {
                result.putString("stream", "PASS: ${KeyLossRecoveryVerification.run(this)} isolated key-loss recovery checks; no transport or real history changes")
                finish(Activity.RESULT_OK, result); return
            }
            if (archiveCleanup) {
                result.putString("stream", ArchiveCleanupVerification.run(this))
                finish(Activity.RESULT_OK, result); return
            }
            if (protectionBiometricAuthorization) {
                result.putString("stream", ProtectionAuthorizationVerification.run(this, biometric = true))
                finish(Activity.RESULT_OK, result); return
            }
            if (protectionRoutes) {
                result.putString("stream", ProtectionRoutesVerification.run(this))
                finish(Activity.RESULT_OK, result); return
            }
            if (protectionLifecycle) {
                result.putString("stream", ProtectionLifecycleVerification.run(this))
                finish(Activity.RESULT_OK, result); return
            }
            if (protectionAuthorization) {
                result.putString("stream", ProtectionAuthorizationVerification.run(this))
                finish(Activity.RESULT_OK, result); return
            }
            if (protectionLockUi) {
                result.putString("stream", ProtectionLockUiVerification.run(this))
                finish(Activity.RESULT_OK, result); return
            }
            if (protectionBiometric) {
                result.putString("stream", ProtectionBiometricVerification.run(this))
                finish(Activity.RESULT_OK, result); return
            }
            if (protectionCredentials) {
                result.putString("stream", ProtectionCredentialsVerification.run(this))
                finish(Activity.RESULT_OK, result); return
            }
            if (backupSnapshot) {
                result.putString("stream", BackupSnapshotVerification.run(this))
                finish(Activity.RESULT_OK, result); return
            }
            if (restoreIngress) {
                result.putString("stream", RestoreIngressVerification.run(this))
                finish(Activity.RESULT_OK, result); return
            }
            if (archiveCapacity) {
                result.putString("stream", ArchiveCapacityVerification.run(this))
                finish(Activity.RESULT_OK, result)
                return
            }
            if (dailyBudget) {
                result.putString("stream", DailyBudgetVerification.run(this))
                finish(Activity.RESULT_OK, result); return
            }
            if (historicalMigrations) {
                result.putString("stream", HistoricalMigrationVerification.run(this))
                finish(Activity.RESULT_OK, result); return
            }
            if (databaseDurability) {
                result.putString("stream", DatabaseDurabilityVerification.run(this))
                finish(Activity.RESULT_OK, result); return
            }
            if (migrationRecovery) {
                result.putString("stream", MigrationRecoveryVerification.run(this))
                finish(Activity.RESULT_OK, result); return
            }
            databaseCrash?.let { mode ->
                result.putString("stream", if (mode == "cleanup") DatabaseCrashVerification.verifyCleanup(this)
                    else DatabaseCrashVerification.run(this, mode, checkNotNull(databaseCrashToken)))
                finish(Activity.RESULT_OK, result); return
            }
            if (archiveInterruption) {
                result.putString("stream", ArchiveInterruptionVerification.run(this))
                finish(Activity.RESULT_OK, result); return
            }
            if (hudBehavior) {
                result.putString("stream", "PASS: ${HudBehaviorVerification.run(this)} synthetic HUD behavior/accessibility checks")
                finish(Activity.RESULT_OK, result); return
            }
            val hiddenProbe = hiddenPlaybackProbe
            if (hiddenProbe != null) {
                result.putString("stream", HiddenPlaybackProbe.run(this, hiddenProbe))
                finish(Activity.RESULT_OK, result); return
            }
            val probe = playbackProbe
            if (probe != null) {
                result.putString("stream", PlaybackProbeVerification.run(this, probe))
                finish(Activity.RESULT_OK, result); return
            }
            if (autoScrollSafety) {
                result.putString("stream", "PASS: ${AutoScrollSafetyVerification.run(this)} synthetic auto-scroll safety checks; no real gestures")
                finish(Activity.RESULT_OK, result); return
            }
            if (scheduleSelective) {
                result.putString("stream", SelectiveScheduleVerification.run(this))
                finish(Activity.RESULT_OK, result); return
            }
            if (scheduleUi || presetUi) {
                result.putString("stream", ScheduleUiVerification.run(this, presets = presetUi))
                finish(Activity.RESULT_OK, result); return
            }
            if (scheduleLive) {
                result.putString("stream", LiveScheduleVerification.run(this))
                finish(Activity.RESULT_OK, result); return
            }
            if (breakLive || breakTimeLive || breakAbsenceLive) {
                result.putString("stream", LiveBreakVerification.run(this, timeOnly = breakTimeLive, absenceOnly = breakAbsenceLive))
                finish(Activity.RESULT_OK, result); return
            }
            if (protection) {
                result.putString("stream", "PASS: ${ProtectionVerification.run(this)} synthetic protection codec/attached-view checks")
                finish(Activity.RESULT_OK, result); return
            }
            if (budgetCoverUi) {
                result.putString("stream", "PASS: ${ProtectionVerification.runBudgetCover(this)} synthetic localized budget cover checks")
                finish(Activity.RESULT_OK, result); return
            }
            if (hudLive) {
                val automation = getUiAutomation(android.app.UiAutomation.FLAG_DONT_SUPPRESS_ACCESSIBILITY_SERVICES)
                automation.serviceInfo = automation.serviceInfo.apply {
                    flags = flags or android.accessibilityservice.AccessibilityServiceInfo.FLAG_RETRIEVE_INTERACTIVE_WINDOWS
                }
                android.os.SystemClock.sleep(4_000)
                result.putString("stream", "PASS: ${LiveHudVerification.run(this, automation)} actual source-HUD interaction checks")
                finish(Activity.RESULT_OK, result); return
            }
            val feed = feedTrial
            if (feed != null) {
                result.putString("stream", FeedTrialVerification.run(this, feed, feedReverse, feedSamples))
                finish(Activity.RESULT_OK, result); return
            }
            val inspection = inspect
            if (inspection != null) {
                result.putString("stream", OperatorInspection.run(this, inspection, inspectPip))
                finish(Activity.RESULT_OK, result); return
            }
            val target = source
            if (target != null) {
                result.putString("stream", LiveSourceVerification.run(this, target, sourceSwipes))
                finish(Activity.RESULT_OK, result)
                return
            }
            verifyAnalytics(emptyArray())
            verifyReels()
            val count = if (beta) BetaVerification.run(this) else 0
            val hudChecks = if (beta) HudBehaviorVerification.run(this) else 0
            val backupUi = if (beta) BackupUiVerification.run(this) else 0
            result.putString("stream", "PASS: analytics and encounter checks; $count isolated beta archive checks; $hudChecks HUD choice/view-state checks; $backupUi attached backup UI checks")
            finish(Activity.RESULT_OK, result)
        } catch (failure: Throwable) {
            val location = failure.stackTrace.firstOrNull { it.className.startsWith("com.attentionstats.") }
                ?.let { " (${it.fileName}:${it.lineNumber})" }.orEmpty()
            result.putString("stream", "FAIL: ${failure.javaClass.simpleName}: ${failure.message?.take(160)}$location")
            finish(Activity.RESULT_CANCELED, result)
        }
    }
}
