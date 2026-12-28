package dev.freeranger.offline

import android.app.job.JobInfo
import android.app.job.JobParameters
import android.app.job.JobScheduler
import android.app.job.JobService
import android.content.ComponentName
import android.content.Context
import android.database.Cursor
import android.database.sqlite.SQLiteDatabase
import android.database.sqlite.SQLiteOpenHelper
import android.util.Log
import java.time.LocalDate
import java.util.concurrent.TimeUnit
import kotlin.concurrent.thread

/** One or more days: as [Day], with only what is an app of its own, longest first. */
internal class Period(val total: Long, val home: Long, val lock: Long, val apps: List<Pair<App, Long>>)

/** How long a day was, and the apps that came to a minute or more, longest first. */
internal class Past(val date: LocalDate, val time: Long, val apps: List<Pair<String, Long>> = emptyList())

/**
 * How long each day was, kept for good: Android forgets after a week or so. A day is written down once it's over. Today is
 * always read from Android.
 *
 * Each day has which way of counting it went by. When that gets better, the days that Android still remembers are counted again.
 */
internal class History private constructor(private val context: Context) : SQLiteOpenHelper(context, "history.db", null, 2) {
    override fun onCreate(db: SQLiteDatabase) {
        db.execSQL("CREATE TABLE day (date TEXT PRIMARY KEY, total INTEGER NOT NULL, home INTEGER NOT NULL, lock INTEGER NOT NULL, counting INTEGER NOT NULL) WITHOUT ROWID")
        db.execSQL("CREATE TABLE time (date TEXT, app TEXT, time INTEGER NOT NULL, PRIMARY KEY (date, app)) WITHOUT ROWID")
        // What they were called, for when they've been uninstalled.
        db.execSQL("CREATE TABLE app (id TEXT PRIMARY KEY, name TEXT NOT NULL) WITHOUT ROWID")
    }

    override fun onUpgrade(db: SQLiteDatabase, from: Int, to: Int) {
        if (from < 2) db.execSQL("ALTER TABLE day ADD COLUMN counting INTEGER NOT NULL DEFAULT 1")
    }

    /** Writes down the days that are over, as far back as Android remembers. */
    @Synchronized
    fun record(today: LocalDate) {
        if (!ScreenTime.allowed(context)) return
        val db = writableDatabase
        // All or none: from the last one written down, everything before it is known to be there or lost.
        db.beginTransaction()
        try {
            var date = today.minusDays(1)
            while (!has(db, date) && ScreenTime.remembers(context, date)) {
                write(db, date, ScreenTime.on(context, date))
                date = date.minusDays(1)
            }
            db.setTransactionSuccessful()
        } finally {
            db.endTransaction()
        }
    }

    private fun has(db: SQLiteDatabase, date: LocalDate) =
        db.rawQuery("SELECT 1 FROM day WHERE date = ? AND counting = $COUNTING", arrayOf("$date")).use { it.moveToFirst() }

    /** Also over what's there, from an older way of counting. */
    private fun write(db: SQLiteDatabase, date: LocalDate, day: Day) {
        val old = db.rawQuery("SELECT app, time FROM time WHERE date = ?", arrayOf("$date")).use { row -> row.all { it.getString(0) to it.getLong(1) } }.toMap()
        // Android's log loses an app when it's uninstalled, and has the time in it as if there was nothing but the lock screen.
        val gone = old.filterKeys { it !in day.apps && Apps.find(context, it) == null }
        val lost = minOf(gone.values.sum(), day.lock)
        db.execSQL("INSERT OR REPLACE INTO day VALUES (?, ?, ?, ?, ?)", arrayOf<Any>("$date", day.total + lost, day.home, day.lock - lost, COUNTING))
        db.execSQL("DELETE FROM time WHERE date = ?", arrayOf("$date"))
        for ((id, time) in day.apps + gone) {
            val app = Apps.find(context, id)
            if (app == null && id !in old) continue
            db.execSQL("INSERT INTO time VALUES (?, ?, ?)", arrayOf<Any>("$date", id, time))
            if (app != null) db.execSQL("INSERT OR REPLACE INTO app VALUES (?, ?)", arrayOf(id, app.name))
        }
    }

    /** How long each day that's known was, first to last: in all or in some [apps]. */
    fun totals(apps: List<String>?, today: LocalDate, now: Day = ScreenTime.on(context, today)): List<Past> {
        if (apps != null) {
            // Written out, as there can be more than Android lets a question have. They come from the app itself, but still.
            val among = apps.filter { it.matches(Regex("[\\w.]+")) }.joinToString(",") { "'$it'" }
            return readableDatabase.rawQuery(
                "SELECT date, (SELECT COALESCE(SUM(time), 0) FROM time WHERE time.date = day.date AND app IN ($among)) FROM day WHERE date < ? ORDER BY date",
                arrayOf("$today"),
            ).use { row -> row.all { Past(LocalDate.parse(it.getString(0)), it.getLong(1)) } } + Past(today, apps.distinct().sumOf { now.apps[it] ?: 0 })
        }
        return readableDatabase.rawQuery("SELECT date, total FROM day WHERE date < ? ORDER BY date", arrayOf("$today"))
            .use { row -> row.all { Past(LocalDate.parse(it.getString(0)), it.getLong(1)) } } + Past(today, now.total)
    }

    /** The same, with what's in them if it's of all apps. */
    fun days(apps: List<String>?, today: LocalDate): List<Past> {
        val now = ScreenTime.on(context, today)
        val totals = totals(apps, today, now)
        if (apps != null) return totals
        val times = readableDatabase.rawQuery(
            "SELECT date, app, time FROM time WHERE date < ? AND time >= $MINUTE ORDER BY date, time DESC",
            arrayOf("$today"),
        ).use { row -> row.all { it.getString(0) to (it.getString(1) to it.getLong(2)) } }.groupBy({ it.first }, { it.second })
        val current = now.apps.toList().filter { (id, time) -> time >= MINUTE && Apps.find(context, id) != null }.sortedByDescending { it.second }
        return totals.map { Past(it.date, it.time, if (it.date == today) current else times["${it.date}"].orEmpty()) }
    }

    private fun <T> Cursor.all(read: (Cursor) -> T): List<T> = buildList { while (moveToNext()) add(read(this@all)) }

    /** The apps with these ids, also the ones that are gone by now. */
    fun apps(ids: Set<String>): List<App> {
        val names = readableDatabase.rawQuery("SELECT id, name FROM app", null).use { row -> row.all { it.getString(0) to it.getString(1) } }.toMap()
        return ids.mapNotNull { id -> names[id]?.let { Apps.recall(context, id, it) } ?: Apps.find(context, id) }
    }

    fun between(first: LocalDate, last: LocalDate, today: LocalDate): Period {
        var total = 0L
        var home = 0L
        var lock = 0L
        val times = HashMap<String, Long>()
        val names = HashMap<String, String>()
        val dates = arrayOf("$first", "${minOf(last, today.minusDays(1))}")
        readableDatabase.rawQuery("SELECT SUM(total), SUM(home), SUM(lock) FROM day WHERE date BETWEEN ? AND ?", dates).use {
            it.moveToFirst()
            total = it.getLong(0)
            home = it.getLong(1)
            lock = it.getLong(2)
        }
        readableDatabase.rawQuery("SELECT app, SUM(time), name FROM time JOIN app ON app = id WHERE date BETWEEN ? AND ? GROUP BY app", dates).use {
            while (it.moveToNext()) {
                times[it.getString(0)] = it.getLong(1)
                names[it.getString(0)] = it.getString(2)
            }
        }
        if (today in first..last) {
            val now = ScreenTime.on(context, today)
            total += now.total
            home += now.home
            lock += now.lock
            for ((id, time) in now.apps) times[id] = (times[id] ?: 0) + time
        }
        val apps = times.entries.sortedByDescending { it.value }.mapNotNull { (id, time) ->
            val app = names[id]?.let { Apps.recall(context, id, it) } ?: Apps.find(context, id)
            app?.let { it to time }
        }
        return Period(total, home, lock, apps)
    }

    companion object {
        private const val MINUTE = 60_000L

        /** Raise it when [ScreenTime.add] counts differently. 2: nothing in the car, and no screensavers. */
        private const val COUNTING = 2

        @Volatile private var only: History? = null

        fun of(context: Context) = only ?: synchronized(this) { only ?: History(context.applicationContext).also { only = it } }
    }
}

/** Keeps the history up while the app isn't opened. */
class RecordJob : JobService() {
    override fun onStartJob(params: JobParameters): Boolean {
        thread {
            try {
                History.of(this).record(LocalDate.now())
            } catch (e: Exception) {
                // There's another chance in half a day, and Android remembers for longer than that.
                Log.w("offline", "Couldn't write down the last days", e)
            }
            jobFinished(params, false)
        }
        return true
    }

    /** What it was at is all done or not at all, and it's no harm if it goes on. */
    override fun onStopJob(params: JobParameters) = false

    internal companion object {
        private const val ID = 0x0ff1_0001

        fun keepUp(context: Context) {
            val jobs = context.getSystemService(JobScheduler::class.java)
            if (jobs.getPendingJob(ID) != null) return
            jobs.schedule(
                JobInfo.Builder(ID, ComponentName(context, RecordJob::class.java))
                    .setPeriodic(TimeUnit.HOURS.toMillis(12))
                    .setPersisted(true)
                    .build(),
            )
        }
    }
}
