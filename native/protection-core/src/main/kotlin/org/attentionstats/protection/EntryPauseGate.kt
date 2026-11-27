package org.attentionstats.protection

/** An observed foreground visit, never a claim that an app process was launched. */
class EntryPauseGate {
    data class Waiting(val packageName: String, val remainingMs: Long, val deadline: Long, val seconds: Int) {
        val canContinue: Boolean get() = remainingMs == 0L
    }
    private var visit: String? = null
    private var seconds: Int? = null
    private var deadline: Long? = null
    private var continued = false
    private var lastElapsed = 0L

    /** Null means no reliable application foreground (for example an IME or a transient missing root). */
    @Synchronized
    fun observe(packageName: String?, elapsed: Long, choices: Map<String, Int>): Waiting? {
        require(elapsed >= 0 && choices.values.all { it in 1..30 })
        if (elapsed < lastElapsed) clear()
        lastElapsed = elapsed
        if (packageName == null) return null
        val nextSeconds = choices[packageName]
        if (visit != packageName || seconds != nextSeconds) {
            visit = packageName
            seconds = nextSeconds
            deadline = nextSeconds?.let { elapsed + minOf(it * 1000L, Long.MAX_VALUE - elapsed) }
            continued = false
        }
        if (continued) return null
        val until = deadline ?: return null
        // Reaching zero only enables the action; it never opens or approves anything automatically.
        return Waiting(packageName, (until - elapsed).coerceAtLeast(0), until, checkNotNull(nextSeconds))
    }

    @Synchronized
    fun continueVisit(packageName: String, elapsed: Long): Boolean {
        val until = deadline ?: return false
        if (packageName != visit || elapsed < lastElapsed || elapsed < until || continued) return false
        lastElapsed = elapsed
        continued = true
        return true
    }

    /** Lock, service restart or an explicitly invalidated foreground sequence starts a fresh visit. */
    @Synchronized
    fun clear() {
        visit = null
        seconds = null
        deadline = null
        continued = false
        lastElapsed = 0
    }
}
