package co.finn.app;

import android.app.UiModeManager;
import android.graphics.Color;
import android.os.Build;
import android.view.Window;

import androidx.core.view.WindowCompat;
import androidx.core.view.WindowInsetsControllerCompat;

import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

/**
 * Tema claro, oscuro o Atardecer elegido en Ajustes de Finno.
 * Pone los íconos de la barra de estado y de navegación del color que se lea, y (Android 12+)
 * le dice a Android el tema de Finno para que la pantalla de inicio salga del mismo color la próxima vez.
 * Si llega "fondo" (color #rrggbb, lo usa el tema Atardecer), ese color va detrás de la app y en las barras.
 */
@CapacitorPlugin(name = "Tema")
public class TemaPlugin extends Plugin {

    /** Colores originales de las barras, para devolverlos cuando se quita el tema con fondo propio. */
    private Integer barraEstado0, barraNav0;

    @PluginMethod
    @SuppressWarnings("deprecation")
    public void aplicar(PluginCall call) {
        final String modo = call.getString("modo", "auto");
        final boolean oscuro = Boolean.TRUE.equals(call.getBoolean("oscuro", false));
        Integer f = null;
        final String fondoTxt = call.getString("fondo", null);
        if (fondoTxt != null) {
            try { f = Color.parseColor(fondoTxt); } catch (IllegalArgumentException ignored) { }
        }
        final Integer fondo = f;
        getActivity().runOnUiThread(() -> {
            try {
                Window w = getActivity().getWindow();
                WindowInsetsControllerCompat c = WindowCompat.getInsetsController(w, w.getDecorView());
                c.setAppearanceLightStatusBars(!oscuro);
                c.setAppearanceLightNavigationBars(!oscuro);
                w.getDecorView().setBackgroundColor(fondo != null ? fondo : (oscuro ? 0xFF000000 : 0xFFF2F2F7));
                if (barraEstado0 == null) { barraEstado0 = w.getStatusBarColor(); barraNav0 = w.getNavigationBarColor(); }
                w.setStatusBarColor(fondo != null ? fondo : barraEstado0);
                w.setNavigationBarColor(fondo != null ? fondo : barraNav0);
                if (Build.VERSION.SDK_INT >= 31) {
                    UiModeManager um = getContext().getSystemService(UiModeManager.class);
                    int m = "claro".equals(modo) ? UiModeManager.MODE_NIGHT_NO
                          : ("oscuro".equals(modo) || "atardecer".equals(modo)) ? UiModeManager.MODE_NIGHT_YES
                          : UiModeManager.MODE_NIGHT_AUTO;
                    if (um != null) um.setApplicationNightMode(m);
                }
            } catch (Exception ignored) { }
            call.resolve();
        });
    }
}
