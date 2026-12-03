package co.finn.app;

import android.os.Bundle;

import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {
    @Override
    public void onCreate(Bundle savedInstanceState) {
        // Plugin propio: descarga e instala las versiones nuevas de Finn (como Ada).
        registerPlugin(ActualizadorPlugin.class);
        // Plugin propio: tema claro / oscuro elegido en Ajustes.
        registerPlugin(TemaPlugin.class);
        // Plugin propio: cifra los datos guardados con una llave del celular (Android Keystore).
        registerPlugin(BovedaPlugin.class);
        super.onCreate(savedInstanceState);
        // Sin barra de desplazamiento: era la línea gris que se veía a la derecha al abrir.
        if (getBridge() != null && getBridge().getWebView() != null) {
            getBridge().getWebView().setVerticalScrollBarEnabled(false);
            getBridge().getWebView().setHorizontalScrollBarEnabled(false);
        }
    }
}
