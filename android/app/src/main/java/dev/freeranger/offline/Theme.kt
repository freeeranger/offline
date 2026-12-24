package dev.freeranger.offline

import android.app.UiModeManager
import android.content.Context
import android.content.SharedPreferences

/** What the app remembers. */
internal val Context.settings: SharedPreferences get() = getSharedPreferences("settings", Context.MODE_PRIVATE)

/** Light or dark, handed to Android so that the splash screen and the system bars follow too. */
enum class Theme(private val mode: Int) {
    /** For an app, this follows the phone. */
    System(UiModeManager.MODE_NIGHT_AUTO),
    Light(UiModeManager.MODE_NIGHT_NO),
    Dark(UiModeManager.MODE_NIGHT_YES);

    companion object {
        fun of(context: Context) = entries.find { it.name == context.settings.getString("theme", null) } ?: Dark

        fun set(context: Context, theme: Theme) {
            context.settings.edit().putString("theme", theme.name).apply()
            start(context)
        }

        fun start(context: Context) = context.getSystemService(UiModeManager::class.java).setApplicationNightMode(of(context).mode)
    }
}
