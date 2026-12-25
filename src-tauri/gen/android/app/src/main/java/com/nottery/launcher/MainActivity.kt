package com.nottery.launcher

import android.content.Intent
import android.content.pm.ActivityInfo
import android.os.Bundle
import android.widget.Toast
import androidx.core.view.WindowCompat
import androidx.core.view.WindowInsetsCompat
import androidx.core.view.WindowInsetsControllerCompat
import org.json.JSONObject
import java.io.File
import kotlin.concurrent.thread

class MainActivity : TauriActivity() {
  @Volatile private var watching = true

  override fun onCreate(savedInstanceState: Bundle?) {
    requestedOrientation = ActivityInfo.SCREEN_ORIENTATION_LANDSCAPE
    super.onCreate(savedInstanceState)
    hideSystemBars()
    startLaunchWatcher()
  }

  override fun onWindowFocusChanged(hasFocus: Boolean) {
    super.onWindowFocusChanged(hasFocus)
    if (hasFocus) hideSystemBars()
  }

  private fun hideSystemBars() {
    WindowCompat.setDecorFitsSystemWindows(window, false)
    val controller = WindowInsetsControllerCompat(window, window.decorView)
    controller.hide(WindowInsetsCompat.Type.systemBars())
    controller.systemBarsBehavior =
      WindowInsetsControllerCompat.BEHAVIOR_SHOW_TRANSIENT_BARS_BY_SWIPE
  }

  private fun startLaunchWatcher() {
    thread(isDaemon = true) {
      val reqFile = File(filesDir, "nottery-client/launch_request.json")
      while (watching) {
        if (reqFile.exists()) {
          try {
            val json = JSONObject(reqFile.readText())
            reqFile.delete()
            runOnUiThread { handleMinecraftLaunch(json) }
          } catch (_: Exception) {}
        }
        Thread.sleep(400)
      }
    }
  }

  private fun handleMinecraftLaunch(cfg: JSONObject) {
    val version = cfg.optString("version")
    val loader = cfg.optString("loader")
    val runtimeIntent = Intent("com.nottery.launcher.ACTION_LAUNCH_MC").apply {
      setPackage(packageName)
      putExtra("version", version)
      putExtra("loader", loader)
      putExtra("ramMb", cfg.optInt("ramMb", 2048))
      putExtra("gameDir", cfg.optString("gameDir"))
      putExtra("assetsDir", cfg.optString("assetsDir"))
      putExtra("assetIndex", cfg.optString("assetIndex"))
      putExtra("versionType", cfg.optString("versionType"))
      putExtra("mainClass", cfg.optString("mainClass"))
      putExtra("classpathJson", cfg.optJSONArray("classpath")?.toString() ?: "[]")
      putExtra("serverIp", cfg.optString("serverIp"))
      putExtra("username", cfg.optString("username"))
      putExtra("uuid", cfg.optString("uuid"))
      putExtra("accessToken", cfg.optString("accessToken"))
    }
    if (runtimeIntent.resolveActivity(packageManager) != null) {
      startActivity(runtimeIntent)
    } else {
      Toast.makeText(
        this,
        "Nottery $version ($loader) prepared — ready for runtime module!",
        Toast.LENGTH_LONG
      ).show()
    }
  }

  override fun onDestroy() {
    watching = false
    super.onDestroy()
  }
}
