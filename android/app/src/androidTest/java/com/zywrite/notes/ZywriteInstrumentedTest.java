package com.zywrite.notes;

import static org.junit.Assert.assertEquals;

import android.content.Context;
import androidx.test.ext.junit.runners.AndroidJUnit4;
import androidx.test.platform.app.InstrumentationRegistry;
import org.junit.Test;
import org.junit.runner.RunWith;

/** Instrumented test verifying Zywrite's Android package configuration. */
@RunWith(AndroidJUnit4.class)
public class ZywriteInstrumentedTest {

  @Test
  public void appPackageNameMatchesZywrite() {
    Context appContext = InstrumentationRegistry.getInstrumentation().getTargetContext();
    assertEquals("com.zywrite.notes", appContext.getPackageName());
  }
}
