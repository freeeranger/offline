package dev.freeranger.offline

import android.content.Context
import android.content.Intent
import android.content.pm.ApplicationInfo
import android.content.pm.PackageManager
import android.graphics.Bitmap
import android.graphics.BitmapFactory
import android.graphics.Canvas
import android.graphics.Color
import android.graphics.drawable.Drawable
import android.net.Uri
import androidx.core.graphics.createBitmap
import java.io.File
import java.text.Collator
import java.util.concurrent.ConcurrentHashMap

/**
 * An app as people know it. [icon] is the address of a picture, [kind] what its maker or the store says it is: one of
 * the names in [Apps.kind], or empty.
 */
internal class App(val id: String, val name: String, val icon: String, val kind: String)

internal object Apps {
    private const val ICON_DP = 44

    /** Null for what isn't an app of its own: the home screen, parts of Android, and anything since uninstalled. */
    fun find(context: Context, id: String): App? {
        val packages = context.packageManager
        if (id == home(packages) || packages.getLaunchIntentForPackage(id) == null) return null
        return try {
            val installed = packages.getPackageInfo(id, 0)
            val info = installed.applicationInfo ?: return null
            App(id, info.loadLabel(packages).toString(), icon(context, id, installed.lastUpdateTime), kind(info.category))
        } catch (_: PackageManager.NameNotFoundException) {
            null
        }
    }

    /** One that may be gone by now, as it was called then. Its picture is still here. */
    fun recall(context: Context, id: String, name: String): App = find(context, id)
        ?: App(id, name, (icons(context).listFiles { file -> file.name.startsWith("$id-") }?.firstOrNull() ?: missing(context)).let { Uri.fromFile(it).toString() }, "")

    private fun missing(context: Context) = File(icons(context), "missing.png").also {
        if (!it.exists()) draw(context, context.packageManager.defaultActivityIcon, it)
    }

    /** Everything that can be opened, by name. Slow the first time, as it draws all their pictures. */
    fun all(context: Context): List<App> =
        context.packageManager.queryIntentActivities(Intent(Intent.ACTION_MAIN).addCategory(Intent.CATEGORY_LAUNCHER), 0)
            .map { it.activityInfo.packageName }.distinct()
            .mapNotNull { find(context, it) }
            .sortedWith(compareBy(Collator.getInstance()) { it.name })

    /** The names src/given.ts knows them by. */
    fun kind(category: Int) = when (category) {
        ApplicationInfo.CATEGORY_GAME -> "game"
        ApplicationInfo.CATEGORY_AUDIO -> "audio"
        ApplicationInfo.CATEGORY_VIDEO -> "video"
        ApplicationInfo.CATEGORY_IMAGE -> "image"
        ApplicationInfo.CATEGORY_SOCIAL -> "social"
        ApplicationInfo.CATEGORY_NEWS -> "news"
        ApplicationInfo.CATEGORY_MAPS -> "maps"
        ApplicationInfo.CATEGORY_PRODUCTIVITY -> "productivity"
        else -> ""
    }

    /** The home screen's package. */
    fun home(packages: PackageManager): String? =
        packages.resolveActivity(Intent(Intent.ACTION_MAIN).addCategory(Intent.CATEGORY_HOME), PackageManager.MATCH_DEFAULT_ONLY)
            ?.activityInfo?.packageName

    /** Drawn once for each version of the app, in the shape this phone gives its icons. */
    @Synchronized
    private fun icon(context: Context, id: String, version: Long): String {
        val folder = icons(context)
        val file = File(folder, "$id-$version.png")
        if (!file.exists()) {
            val icon = context.packageManager.getApplicationIcon(id)
            folder.listFiles { old -> old.name.startsWith("$id-") }?.forEach { it.delete() }
            draw(context, icon, file)
        }
        return Uri.fromFile(file).toString()
    }

    private fun draw(context: Context, icon: Drawable, file: File) {
        val size = Math.round(ICON_DP * context.resources.displayMetrics.density)
        val picture = createBitmap(size, size)
        icon.apply { setBounds(0, 0, size, size) }.draw(Canvas(picture))
        // Whole or not at all.
        val part = File(file.parentFile, "${file.nameWithoutExtension}.part")
        part.outputStream().use { picture.compress(Bitmap.CompressFormat.PNG, 100, it) }
        part.renameTo(file)
    }

    private val colors = ConcurrentHashMap<String, String>()

    /** The colour a picture is known by, as '#RRGGBB'. Empty if it's black, white or grey. */
    fun color(icon: String): String = colors.getOrPut(icon) {
        val picture = BitmapFactory.decodeFile(Uri.parse(icon).path) ?: return ""
        val pixels = IntArray(picture.width * picture.height).also { picture.getPixels(it, 0, picture.width, 0, 0, picture.width, picture.height) }
        main(pixels)?.let { "#%06X".format(it and 0xFFFFFF) }.orEmpty()
    }

    /** The hue there's most of, counting strong colours for more than pale and dark ones, and as it is on average. */
    fun main(pixels: IntArray): Int? {
        val solid = pixels.filter { Color.alpha(it) >= 128 }
        val weights = FloatArray(HUES)
        val hsv = FloatArray(3)
        // Which part of the colour wheel it's in, and how strong. Null for what looks grey.
        fun read(pixel: Int): Pair<Int, Float>? {
            Color.colorToHSV(pixel, hsv)
            val strength = hsv[1] * hsv[2]
            return if (strength < 0.2f) null else (hsv[0] / 360 * HUES).toInt() % HUES to strength
        }
        for (pixel in solid) read(pixel)?.let { (hue, strength) -> weights[hue] += strength }
        // With the ones beside it, as a colour can lie on the border between two.
        fun around(hue: Int) = (-1..1).map { (hue + it + HUES) % HUES }
        val best = weights.indices.maxBy { hue -> around(hue).sumOf { weights[it].toDouble() } + weights[hue] }
        val near = around(best)
        if (near.sumOf { weights[it].toDouble() } <= solid.size * LEAST) return null
        val sums = DoubleArray(4)
        for (pixel in solid) {
            val (hue, strength) = read(pixel) ?: continue
            if (hue !in near) continue
            sums[0] += Color.red(pixel) * strength.toDouble()
            sums[1] += Color.green(pixel) * strength.toDouble()
            sums[2] += Color.blue(pixel) * strength.toDouble()
            sums[3] += strength.toDouble()
        }
        val (red, green, blue) = sums.take(3).map { Math.round(it / sums[3]).toInt() }
        return Color.rgb(red, green, blue)
    }

    private const val HUES = 24

    /** Less than this much of a picture is a detail, not what it's known by. */
    private const val LEAST = 0.03

    /** Kept for good, as the history has apps that aren't on the phone any more. */
    private fun icons(context: Context) = File(context.filesDir, "icons").apply { mkdirs() }
}
