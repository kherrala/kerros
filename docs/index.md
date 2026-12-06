---
layout: false
title: Draw it, or write it. Walk through every floor.
description: Open-source indoor mapping & declarative Floorplan DSL. Author connected multi-floor buildings visually or in code, connect AI agents over MCP, explore in 3D and POV, and export vector PDF, SVG, and DXF.
---

<script setup>
import { onMounted, onUnmounted } from 'vue';
import { mountLanding } from '../website/landing.js';
import '../website/landing.css';
let cleanup;
onMounted(() => { cleanup = mountLanding(); });
onUnmounted(() => cleanup?.());
</script>

<!--@include: ../website/landing.html-->
