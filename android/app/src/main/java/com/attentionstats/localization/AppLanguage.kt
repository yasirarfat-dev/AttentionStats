package com.attentionstats.localization

import android.content.Context
import com.attentionstats.BuildConfig
import org.json.JSONObject
import java.util.Locale

/** Explicit device-local choice, independent of phone and source-app locales. */
internal object AppLanguage {
    private const val DEFAULT = "en"
    private const val CATALOGS = "locales"
    private val code = Regex("[a-z]{2,3}(?:-[A-Za-z0-9]{2,8})*")

    private fun settings(context: Context) =
        context.getSharedPreferences("app-language", Context.MODE_PRIVATE)

    private fun supported(context: Context, language: String) =
        language == DEFAULT || (code.matches(language) && context.assets.list(CATALOGS)?.contains("$language.json") == true)

    fun read(context: Context): String =
        if (BuildConfig.ADDITIONAL_LANGUAGES_ENABLED) {
            settings(context).getString("language", null)?.takeIf { supported(context, it) } ?: DEFAULT
        } else DEFAULT

    fun save(context: Context, language: String): Boolean =
        if (BuildConfig.ADDITIONAL_LANGUAGES_ENABLED) {
            supported(context, language) && settings(context).edit().putString("language", language).commit()
        } else language == DEFAULT

    data class ReminderCopy(val title: String, val message: String)

    fun reminderCopy(context: Context): ReminderCopy {
        val messages = catalog(context, read(context)).getJSONObject("messages")
        return ReminderCopy(
            messages.getString("reflectionReminderTitle"),
            messages.getString("reflectionReminderMessage"),
        )
    }

    /** Call on the service worker when a new opening pause is published. */
    fun openingPauseCopy(context: Context): OpeningPauseCopy? = coverCopy(context, OpeningPauseCopy::from)

    /** Call on the service worker when a new budget cover is published. */
    fun budgetCoverCopy(context: Context): BudgetCoverCopy? = coverCopy(context, BudgetCoverCopy::from)

    private fun <T> coverCopy(context: Context, parse: (JSONObject) -> T): T? {
        val selected = runCatching { read(context) }.getOrDefault(DEFAULT)
        val copy = runCatching { parse(catalog(context, selected)) }.getOrNull()
        if (copy != null || selected == DEFAULT) return copy
        return runCatching { parse(catalog(context, DEFAULT)) }.getOrNull()
    }

    private fun catalog(context: Context, language: String): JSONObject =
        context.assets.open("$CATALOGS/$language.json").bufferedReader(Charsets.UTF_8).use {
            JSONObject(it.readText())
        }
}

internal data class BudgetCoverCopy(
    val locale: Locale,
    val title: String,
    val detail: String,
    val okay: String,
    val allow: String,
    val allowSpoken: String,
    val fewer: String,
    val more: String,
    val visitCount: String,
    val countdown: String,
) {
    companion object {
        fun from(catalog: JSONObject): BudgetCoverCopy {
            val messages = catalog.getJSONObject("messages")
            return BudgetCoverCopy(
                locale = Locale.forLanguageTag(catalog.getString("locale")),
                title = messages.getString("budgetCoverTitle"),
                detail = messages.getString("budgetCoverDetail"),
                okay = messages.getString("budgetCoverOkay"),
                allow = messages.getString("budgetCoverAllow"),
                allowSpoken = messages.getString("budgetCoverAllowSpoken"),
                fewer = messages.getString("budgetCoverFewerMinutes"),
                more = messages.getString("budgetCoverMoreMinutes"),
                visitCount = messages.getString("budgetCoverVisitCount"),
                countdown = messages.getString("openingCoverCountdown"),
            )
        }
    }
}

internal data class OpeningPauseCopy(
    val locale: Locale,
    val title: String,
    val detail: String,
    val home: String,
    val proceed: String,
    val countdown: String,
    val inhale: String,
    val hold: String,
    val exhale: String,
    val breathingSteps: String,
    val breathingDescription: String,
    val prompt: String,
    val choicesTitle: String,
    val choicesCount: String,
    val choiceDescription: String,
    val celebration: String,
    val activities: List<Activity>,
) {
    data class Activity(val label: String, val response: String)

    companion object {
        fun from(catalog: JSONObject): OpeningPauseCopy {
            val messages = catalog.getJSONObject("messages")
            return OpeningPauseCopy(
                locale = Locale.forLanguageTag(catalog.getString("locale")),
                title = messages.getString("openingCoverTitle"),
                detail = messages.getString("openingCoverDetail"),
                home = messages.getString("openingCoverHome"),
                proceed = messages.getString("openingCoverContinue"),
                countdown = messages.getString("openingCoverCountdown"),
                inhale = messages.getString("openingBreathIn"),
                hold = messages.getString("openingBreathHold"),
                exhale = messages.getString("openingBreathOut"),
                breathingSteps = messages.getString("openingBreathSteps"),
                breathingDescription = messages.getString("openingBreathDescription"),
                prompt = messages.getString("openingCoverPrompt"),
                choicesTitle = messages.getString("openingChoicesTitle"),
                choicesCount = messages.getString("openingChoicesCount"),
                choiceDescription = messages.getString("openingChoiceDescription"),
                celebration = messages.getString("openingChoiceCelebration"),
                activities = listOf("Walk", "Read", "Water", "Stretch", "Call", "Outside").map { key ->
                    Activity(messages.getString("openingChoice$key"), messages.getString("openingResponse$key"))
                },
            )
        }
    }
}
