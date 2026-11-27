package com.attentionstats.reels

import android.os.Build
import android.os.Handler
import android.os.Looper
import android.service.quicksettings.Tile
import android.service.quicksettings.TileService
import com.attentionstats.R
import org.json.JSONObject

/** Display preference only. Uses the same revision-checked write as Settings. */
class CounterTileService : TileService() {
    private val main = Handler(Looper.getMainLooper())
    private var listening = false
    private var request = 0
    private var changing = false
    private val coordinator get() = ReelsCoordinator.get(this)

    override fun onStartListening() {
        super.onStartListening()
        listening = true
        refresh()
    }

    override fun onStopListening() {
        listening = false
        request++
        super.onStopListening()
    }

    override fun onClick() {
        super.onClick()
        // Changing a preference from the lock screen requires the phone's unlock.
        if (isLocked) unlockAndRun { toggle() } else toggle()
    }

    private fun refresh() {
        val serial = ++request
        coordinator.snapshot({ raw ->
            main.post { if (listening && serial == request) show(raw) }
        }, {
            main.post { if (listening && serial == request) unavailable() }
        })
    }

    private fun toggle() {
        if (changing) return
        changing = true
        request++ // Fence any older listening snapshot before starting this write.
        coordinator.snapshot({ raw ->
            try {
                val snapshot = JSONObject(raw)
                coordinator.setOverlay(!snapshot.getBoolean("overlayEnabled"), snapshot.getString("revision"), { updated ->
                    main.post {
                        changing = false
                        if (listening) show(updated)
                    }
                }, { main.post { changing = false; if (listening) refresh() } })
            } catch (_: RuntimeException) {
                main.post { changing = false; if (listening) unavailable() }
            } catch (_: org.json.JSONException) {
                main.post { changing = false; if (listening) unavailable() }
            }
        }, { main.post { changing = false; if (listening) unavailable() } })
    }

    private fun show(raw: String) {
        try {
            val enabled = JSONObject(raw).getBoolean("overlayEnabled")
            qsTile?.apply {
                label = getString(R.string.counter_tile_label)
                state = if (enabled) Tile.STATE_ACTIVE else Tile.STATE_INACTIVE
                contentDescription = getString(if (enabled) R.string.counter_tile_enabled else R.string.counter_tile_hidden)
                if (Build.VERSION.SDK_INT >= 29) subtitle = getString(if (enabled) R.string.counter_tile_on else R.string.counter_tile_off)
                updateTile()
            }
        } catch (_: org.json.JSONException) { unavailable() }
    }

    private fun unavailable() {
        qsTile?.apply {
            state = Tile.STATE_UNAVAILABLE
            contentDescription = getString(R.string.counter_tile_unavailable)
            if (Build.VERSION.SDK_INT >= 29) subtitle = getString(R.string.counter_tile_retry)
            updateTile()
        }
    }
}
