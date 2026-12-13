package com.zywrite.notes;

import static org.junit.Assert.assertEquals;

import org.junit.Test;

/** Unit tests for Zywrite Android helpers. */
public class ZywriteUnitTest {

  @Test
  public void packageNamespaceIsConfigured() {
    assertEquals("com.zywrite.notes", ZywriteUnitTest.class.getPackage().getName());
  }
}
