# ADR 0001: Plugin Admin Pages

## Status

Accepted

## Decision

Plugin admin pages are loaded on demand from the plugin IIFE bundle. The bundle
exposes an `adminPages` map, while the CMS validates the manifest and checks the
page permission before rendering the route.

The build fails when a manifest declares sidebar pages but the generated bundle
does not expose `adminPages`.
