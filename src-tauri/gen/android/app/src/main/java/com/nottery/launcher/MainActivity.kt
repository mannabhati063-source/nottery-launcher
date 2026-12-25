package com.nottery.launcher

import android.content.Intent
import android.content.pm.ActivityInfo
import android.os.Bundle
import android.widget.Toast
import androidx.activity.enableEdgeToEdge
import org.json.JSONObject
import java.io.File
import kotlin.concurrent.thread

class MainActivity : TauriActivity() {
  @Volatile private var watching = true

  override fun onCreate(savedInstanceState: Bundle?) {
    requestedOrientation = ActivityInfo.SCREEN_ORIENTATION_LANDSCAPE
    enableEdgeToEdge()
    super.onCreate(savedInstanceState)
    startLaunchWatcher()
  }

  private fun startLaunchWatcher() {
    thread(isDaemon = true) {
      val reqFile = File(filesDir, "nottery-client/launch_request.json")
      while (watching) {
        if (reqFile.exists()) {
          try {
            val json = JSONObject(reqFile.readText())
            reqFile.delete()
            runOnUiThread {
              handleMinecraftLaunch(json)
            }
          } catch (_: Exception) {
          }
        }
        Thread.sleep(400)
      }
    }
  }

  private fun handleMinecraftLaunch(cfg: JSONObject) {
    val version = cfg.optString("version")
    val loader = cfg.optString("loader")
    val ramMb = cfg.optInt("ramMb", 2048)
    val gameDir = cfg.optString("gameDir")
    val serverIp = cfg.optString("serverIp")
    val username = cfg.optString("username")
    val uuid = cfg.optString("uuid")
    val accessToken = cfg.optString("accessToken")

    // Broadcast / start the embedded Minecraft runtime activity with Nottery's prepared profile
    val runtimeIntent = Intent("com.nottery.launcher.ACTION_LAUNCH_MC").apply {
      setPackage(packageName)
      putExtra("version", version)
      putExtra("loader", loader)
      putExtra("ramMb", ramMb)
      putExtra("gameDir", gameDir)
      putExtra("serverIp", serverIp)
      putExtra("username", username)
      putExtra("uuid", uuid)
      putExtra("accessToken", accessToken)
    }

    if (runtimeIntent.resolveActivity(packageManager) != null) {
      startActivity(runtimeIntent)
    } else {
      Toast.makeText(
        this,
        "Nottery $version ($loader) prepared in $gameDir — ready for runtime module!",
        Toast.LENGTH_LONG
      ).show()
    }
  }

  override fun onDestroy() {
    watching = false
    super.onDestroy()
  }
}
