package com.zywrite.notes;

import android.app.Activity;
import android.content.Context;
import android.os.Bundle;
import android.os.CancellationSignal;
import android.os.ParcelFileDescriptor;
import android.print.PageRange;
import android.print.PrintAttributes;
import android.print.PrintDocumentAdapter;
import android.print.PrintManager;
import android.webkit.WebView;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import java.util.concurrent.atomic.AtomicBoolean;

@CapacitorPlugin(name = "AndroidPdf")
public class AndroidPdfPlugin extends Plugin {
  @PluginMethod
  public void printPage(PluginCall call) {
    final Activity activity = getActivity();
    if (activity == null || activity.isFinishing() || activity.isDestroyed()) {
      call.reject("Activity is unavailable.");
      return;
    }

    final String rawName = call.getString("jobName", "Zywrite Notes");
    final boolean landscape = Boolean.TRUE.equals(call.getBoolean("landscape", false));
    final String trimmed = rawName != null ? rawName.trim() : "";
    final String safeName = trimmed.isEmpty() ? "Zywrite Notes" : trimmed;
    final AtomicBoolean settled = new AtomicBoolean(false);

    activity.runOnUiThread(
        () -> {
          try {
            if (activity.isFinishing() || activity.isDestroyed()) {
              if (settled.compareAndSet(false, true)) {
                call.reject("Activity closed before printing started.");
              }
              return;
            }

            WebView webView = getBridge() != null ? getBridge().getWebView() : null;
            PrintManager printManager =
                (PrintManager) activity.getSystemService(Context.PRINT_SERVICE);
            if (webView == null || printManager == null) {
              if (settled.compareAndSet(false, true)) {
                call.reject("Android printing service is unavailable.");
              }
              return;
            }

            final PrintDocumentAdapter baseAdapter = webView.createPrintDocumentAdapter(safeName);
            PrintDocumentAdapter wrappedAdapter =
                new PrintDocumentAdapter() {
                  @Override
                  public void onStart() {
                    baseAdapter.onStart();
                  }

                  @Override
                  public void onLayout(
                      PrintAttributes oldAttributes,
                      PrintAttributes newAttributes,
                      CancellationSignal cancellationSignal,
                      LayoutResultCallback callback,
                      Bundle extras) {
                    baseAdapter.onLayout(
                        oldAttributes, newAttributes, cancellationSignal, callback, extras);
                  }

                  @Override
                  public void onWrite(
                      PageRange[] pages,
                      ParcelFileDescriptor destination,
                      CancellationSignal cancellationSignal,
                      WriteResultCallback callback) {
                    baseAdapter.onWrite(pages, destination, cancellationSignal, callback);
                  }

                  @Override
                  public void onFinish() {
                    try {
                      baseAdapter.onFinish();
                    } finally {
                      if (settled.compareAndSet(false, true)) {
                        call.resolve();
                      }
                    }
                  }
                };

            PrintAttributes.Builder builder =
                new PrintAttributes.Builder()
                    .setMediaSize(
                        landscape
                            ? PrintAttributes.MediaSize.ISO_A4.asLandscape()
                            : PrintAttributes.MediaSize.ISO_A4);
            printManager.print(safeName, wrappedAdapter, builder.build());
          } catch (RuntimeException ex) {
            if (settled.compareAndSet(false, true)) {
              call.reject("Could not launch Android print dialog.", ex);
            }
          }
        });
  }
}
