package dev.freeranger.offline

import android.app.Application
import android.content.ComponentName
import android.content.Intent
import android.content.IntentFilter
import android.graphics.BitmapFactory
import android.graphics.Color
import android.graphics.drawable.ColorDrawable
import android.net.Uri
import org.junit.Assert.assertEquals
import org.junit.Assert.assertNull
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner
import org.robolectric.RuntimeEnvironment
import org.robolectric.Shadows.shadowOf
import org.robolectric.annotation.Config
import org.robolectric.annotation.GraphicsMode

@RunWith(RobolectricTestRunner::class)
@Config(application = Application::class)
@GraphicsMode(GraphicsMode.Mode.NATIVE)
class AppsTest {
    private val app: Application = RuntimeEnvironment.getApplication()
    private val phone = shadowOf(app.packageManager)

    private fun install(id: String, vararg categories: String) {
        phone.installPackage(android.content.pm.PackageInfo().apply {
            packageName = id
            applicationInfo = android.content.pm.ApplicationInfo().apply { packageName = id; name = id; nonLocalizedLabel = "The $id"; category = android.content.pm.ApplicationInfo.CATEGORY_SOCIAL }
        })
        val screen = ComponentName(id, "$id.Main")
        phone.addActivityIfNotPresent(screen)
        for (category in categories) {
            phone.addIntentFilterForActivity(screen, IntentFilter(Intent.ACTION_MAIN).apply {
                addCategory(category)
                addCategory(Intent.CATEGORY_DEFAULT)
            })
        }
        phone.setApplicationIcon(id, ColorDrawable(Color.RED))
    }

    @Test fun hasANameAndAPicture() {
        install("chat", Intent.CATEGORY_LAUNCHER)
        val found = Apps.find(app, "chat")!!
        assertEquals("The chat", found.name)
        assertEquals("social", found.kind)
        val picture = BitmapFactory.decodeFile(Uri.parse(found.icon).path)
        assertEquals(Color.RED, picture.getPixel(picture.width / 2, picture.height / 2))
        assertEquals(found.icon, Apps.find(app, "chat")!!.icon)
    }

    @Test fun knowsTheColorOfAnIcon() {
        install("chat", Intent.CATEGORY_LAUNCHER)
        assertEquals("#FF0000", Apps.color(Apps.find(app, "chat")!!.icon))
        fun main(vararg parts: Pair<Int, Int>) = Apps.main(parts.flatMap { (count, color) -> List(count) { color } }.toIntArray())
        val orange = Color.rgb(240, 100, 20)
        // A white mark on a colour, and a coloured one on white.
        assertEquals(orange, main(60 to orange, 40 to Color.WHITE))
        assertEquals(orange, main(20 to orange, 80 to Color.WHITE))
        // Nothing counts that can't be seen, and the strong one is what's noticed.
        assertEquals(orange, main(20 to orange, 80 to Color.argb(20, 0, 0, 255)))
        assertEquals(orange, main(30 to orange, 60 to Color.rgb(200, 220, 255)))
        // On both sides of where red begins and ends.
        assertEquals(Color.rgb(250, 10, 10), main(50 to Color.rgb(250, 20, 0), 50 to Color.rgb(250, 0, 20)))
        assertNull(main(70 to Color.BLACK, 29 to Color.WHITE, 1 to orange))
        assertNull(main(100 to Color.rgb(28, 30, 36)))
        assertNull(main())
    }

    @Test fun listsWhatCanBeOpened() {
        install("zebra", Intent.CATEGORY_LAUNCHER)
        install("ant", Intent.CATEGORY_LAUNCHER)
        install("part")
        assertEquals(listOf("ant", "zebra"), Apps.all(app).map { it.id })
    }

    @Test fun leavesOutWhatIsNoApp() {
        install("launcher", Intent.CATEGORY_HOME, Intent.CATEGORY_LAUNCHER)
        install("part")
        assertNull(Apps.find(app, "launcher"))
        assertNull(Apps.find(app, "part"))
        assertNull(Apps.find(app, "uninstalled"))
    }
}
