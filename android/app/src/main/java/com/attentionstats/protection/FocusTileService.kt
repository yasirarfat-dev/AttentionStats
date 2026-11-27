package com.attentionstats.protection

import android.annotation.SuppressLint
import android.app.PendingIntent
import android.content.Intent
import android.net.Uri
import android.os.Build
import android.service.quicksettings.Tile
import android.service.quicksettings.TileService
import com.attentionstats.MainActivity
import com.attentionstats.R

/** Opens the existing review; no saved targets, duration or approval is inferred by the tile. */
class FocusTileService : TileService() {
    override fun onStartListening() {
        super.onStartListening()
        qsTile?.apply {
            label = getString(R.string.focus_tile_label)
            // This is a navigation action, not a toggle or an indication of enforcement.
            state = Tile.STATE_INACTIVE
            contentDescription = getString(R.string.focus_tile_description)
            if (Build.VERSION.SDK_INT >= 29) subtitle = getString(R.string.focus_tile_review)
            updateTile()
        }
    }

    override fun onClick() {
        super.onClick()
        if (isLocked) unlockAndRun { openFocus() } else openFocus()
    }

    @Suppress("DEPRECATION") // Intent overload is required on Android 13 and earlier.
    @SuppressLint("StartActivityAndCollapseDeprecated") // Runtime API guard below keeps Intent off Android 14+.
    private fun openFocus() {
        val intent = Intent(this, MainActivity::class.java)
            .setAction(Intent.ACTION_VIEW)
            .setData(Uri.parse("attentionstats://protect/focus"))
            .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_CLEAR_TOP)
        if (Build.VERSION.SDK_INT >= 34) {
            startActivityAndCollapse(PendingIntent.getActivity(this, 240, intent,
                PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE))
        } else startActivityAndCollapse(intent)
    }
}
