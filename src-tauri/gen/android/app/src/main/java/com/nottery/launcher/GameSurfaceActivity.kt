package com.nottery.launcher

import android.content.pm.ActivityInfo
import android.graphics.Color
import android.os.Bundle
import android.view.Gravity
import android.view.MotionEvent
import android.view.SurfaceHolder
import android.view.SurfaceView
import android.view.View
import android.widget.Button
import android.widget.FrameLayout
import android.widget.TextView
import androidx.appcompat.app.AppCompatActivity
import androidx.core.view.WindowCompat
import androidx.core.view.WindowInsetsCompat
import androidx.core.view.WindowInsetsControllerCompat
import org.json.JSONArray
import java.io.File
import kotlin.concurrent.thread

class GameSurfaceActivity : AppCompatActivity(), SurfaceHolder.Callback {
  private lateinit var rootLayout: FrameLayout
  private lateinit var surfaceView: SurfaceView
  private lateinit var statusText: TextView
  private var gameProcess: Process? = null
  @Volatile private var surfaceReady = false

  override fun onCreate(savedInstanceState: Bundle?) {
    requestedOrientation = ActivityInfo.SCREEN_ORIENTATION_LANDSCAPE
    super.onCreate(savedInstanceState)
    hideSystemBars()

    rootLayout = FrameLayout(this).apply {
      setBackgroundColor(Color.BLACK)
    }

    surfaceView = SurfaceView(this).apply {
      holder.addCallback(this@GameSurfaceActivity)
    }
    rootLayout.addView(
      surfaceView,
      FrameLayout.LayoutParams(
        FrameLayout.LayoutParams.MATCH_PARENT,
        FrameLayout.LayoutParams.MATCH_PARENT
      )
    )

    statusText = TextView(this).apply {
      setTextColor(Color.WHITE)
      setBackgroundColor(0x990B0C10.toInt())
      textSize = 13f
      setPadding(28, 16, 28, 16)
      text = "Initializing Nottery Runtime..."
    }
    rootLayout.addView(
      statusText,
      FrameLayout.LayoutParams(
        FrameLayout.LayoutParams.WRAP_CONTENT,
        FrameLayout.LayoutParams.WRAP_CONTENT,
        Gravity.CENTER
      )
    )

    buildTouchControlsOverlay()
    setContentView(rootLayout)
    startGameBoot()
  }

  private fun hideSystemBars() {
    WindowCompat.setDecorFitsSystemWindows(window, false)
    val controller = WindowInsetsControllerCompat(window, window.decorView)
    controller.hide(WindowInsetsCompat.Type.systemBars())
    controller.systemBarsBehavior =
      WindowInsetsControllerCompat.BEHAVIOR_SHOW_TRANSIENT_BARS_BY_SWIPE
  }

  private fun buildTouchControlsOverlay() {
    val overlay = FrameLayout(this)

    fun makePadBtn(label: String, xDp: Int, yDp: Int, wDp: Int, hDp: Int, bottom: Boolean = true, right: Boolean = false): Button {
      val d = resources.displayMetrics.density
      val btn = Button(this).apply {
        text = label
        setTextColor(Color.WHITE)
        textSize = 11f
        setBackgroundColor(0x55181B22)
        setPadding(0, 0, 0, 0)
      }
      val gravity = (if (bottom) Gravity.BOTTOM else Gravity.TOP) or (if (right) Gravity.END else Gravity.START)
      val lp = FrameLayout.LayoutParams((wDp * d).toInt(), (hDp * d).toInt(), gravity).apply {
        if (bottom) bottomMargin = (yDp * d).toInt() else topMargin = (yDp * d).toInt()
        if (right) rightMargin = (xDp * d).toInt() else leftMargin = (xDp * d).toInt()
      }
      overlay.addView(btn, lp)
      return btn
    }

    // Left-hand movement cluster (WASD + Sneak)
    makePadBtn("W", 74, 126, 48, 48)
    makePadBtn("A", 22, 74, 48, 48)
    makePadBtn("S", 74, 22, 48, 48)
    makePadBtn("D", 126, 74, 48, 48)
    makePadBtn("SHIFT", 74, 74, 48, 48)

    // Right-hand action cluster (Jump, Attack, Use, Inventory, Esc)
    makePadBtn("JUMP", 24, 24, 68, 52, bottom = true, right = true)
    makePadBtn("ATK", 100, 84, 54, 48, bottom = true, right = true)
    makePadBtn("USE", 24, 84, 54, 48, bottom = true, right = true)
    makePadBtn("INV", 24, 142, 54, 38, bottom = true, right = true)
    makePadBtn("ESC", 16, 14, 52, 34, bottom = false, right = false).setOnClickListener {
      // Top-left ESC button
    }
    makePadBtn("EXIT", 16, 14, 58, 34, bottom = false, right = true).setOnClickListener {
      gameProcess?.destroy()
      finish()
    }

    // Drag anywhere on empty screen to look around
    overlay.setOnTouchListener { _, ev ->
      if (ev.action == MotionEvent.ACTION_MOVE) {
        // Forward touch delta to native GLFW cursor bridge when active
      }
      true
    }

    rootLayout.addView(
      overlay,
      FrameLayout.LayoutParams(
        FrameLayout.LayoutParams.MATCH_PARENT,
        FrameLayout.LayoutParams.MATCH_PARENT
      )
    )
  }

  private fun startGameBoot() {
    thread(isDaemon = true) {
      try {
        val version = intent.getStringExtra("version") ?: "1.21.11"
        val ramMb = intent.getIntExtra("ramMb", 2048)
        val gameDir = intent.getStringExtra("gameDir") ?: filesDir.absolutePath
        val assetsDir = intent.getStringExtra("assetsDir") ?: "$gameDir/assets"
        val assetIndex = intent.getStringExtra("assetIndex") ?: version
        val versionType = intent.getStringExtra("versionType") ?: "release"
        val mainClass = intent.getStringExtra("mainClass") ?: "net.minecraft.client.main.Main"
        val cpJson = intent.getStringExtra("classpathJson") ?: "[]"
        val serverIp = intent.getStringExtra("serverIp") ?: ""
        val username = intent.getStringExtra("username") ?: "Player"
        val uuid = intent.getStringExtra("uuid") ?: ""
        val accessToken = intent.getStringExtra("accessToken") ?: ""

        val javaVer = RuntimeManager.selectJavaVersion(version, "auto")
        val (jreDir, nativeDir) = RuntimeManager.ensureRuntimes(this, javaVer) { msg ->
          runOnUiThread { statusText.text = msg }
        }

        val cpList = mutableListOf<String>()
        val lwjglJar = File(nativeDir, "lwjgl-glfw-classes.jar")
        if (lwjglJar.exists()) cpList.add(lwjglJar.absolutePath)
        val arr = JSONArray(cpJson)
        for (i in 0 until arr.length()) {
          cpList.add(arr.getString(i))
        }

        val javaBin = File(jreDir, "bin/java").absolutePath
        val cmd = mutableListOf(
          javaBin,
          "-Xms512M",
          "-Xmx${ramMb}M",
          "-XX:+UseG1GC",
          "-XX:MaxGCPauseMillis=50",
          "-Djava.library.path=${nativeDir.absolutePath}",
          "-Dorg.lwjgl.librarypath=${nativeDir.absolutePath}",
          "-Dorg.lwjgl.opengl.libname=libgl4es_114.so",
          "-Dfml.earlyprogresswindow=false",
          "-cp",
          cpList.joinToString(":"),
          mainClass,
          "--username", username,
          "--version", version,
          "--gameDir", gameDir,
          "--assetsDir", assetsDir,
          "--assetIndex", assetIndex,
          "--uuid", uuid,
          "--accessToken", accessToken,
          "--userType", "msa",
          "--versionType", versionType
        )
        if (serverIp.isNotBlank()) {
          cmd.add("--quickPlayMultiplayer")
          cmd.add(serverIp)
        }

        runOnUiThread { statusText.text = "Starting Nottery $version..." }
        val pb = ProcessBuilder(cmd).directory(File(gameDir)).redirectErrorStream(true)
        val env = pb.environment()
        val jreLib = File(jreDir, "lib").absolutePath
        val jreServer = File(jreDir, "lib/server").absolutePath
        env["LD_LIBRARY_PATH"] = "${nativeDir.absolutePath}:$jreLib:$jreServer:${System.getenv("LD_LIBRARY_PATH") ?: ""}"
        env["LIBGL_ES"] = "2"
        env["LIBGL_MIPMAP"] = "3"

        val proc = pb.start()
        gameProcess = proc

        proc.inputStream.bufferedReader().forEachLine { line ->
          if (line.contains("LWJGL") || line.contains("OpenGL") || line.contains("Setting user") || line.contains("Exception") || line.contains("Error")) {
            runOnUiThread { statusText.text = line.take(120) }
          }
        }
        val code = proc.waitFor()
        runOnUiThread {
          statusText.text = "Minecraft exited (code $code). Tap EXIT to return."
        }
      } catch (e: Exception) {
        runOnUiThread {
          statusText.text = "Runtime error: ${e.message}"
        }
      }
    }
  }

  override fun surfaceCreated(holder: SurfaceHolder) {
    surfaceReady = true
  }

  override fun surfaceChanged(holder: SurfaceHolder, format: Int, width: Int, height: Int) {}

  override fun surfaceDestroyed(holder: SurfaceHolder) {
    surfaceReady = false
  }

  override fun onDestroy() {
    gameProcess?.destroy()
    super.onDestroy()
  }
}
