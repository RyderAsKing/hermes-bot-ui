/**
 * Bot UI: a messenger-style look for Hermes Bot Mode.
 *
 * Sidebar: round search and new-bot buttons, the main bot as a featured
 * card, then one compact row per bot, and your name at the bottom.
 * Chat: bot replies are grey bubbles on the left, your messages are bubbles
 * in the open bot's colour on the right. Tool calls, reasoning and changed-file
 * cards are hidden. The composer is a solid pill that says "Message <bot>".
 *
 * It sits on top of the built-in Bots pane, so opening, searching and
 * creating bots keep working. Static CSS plus a small, throttled DOM pass:
 * the stylesheet is written once, never on every page change.
 */

import { host, Input, atom, useValue } from '@hermes/plugin-sdk'
import { jsx, jsxs } from 'react/jsx-runtime'

const STYLE_ID = 'bot-ui-style'
const FOOTER_ID = 'bot-ui-footer'
const PILL_ID = 'bot-ui-pill'
const SEARCH_ID = 'bot-ui-search'
const BOTS_PANE = 'hermes-bots:pane'
const DEFAULTS = { name: 'You', featuredBot: '' }

/** The bot shown large at the top: the one picked in settings, else the
 *  main bot of a connected gateway, else this device's main bot. */
function pickFeatured(keys, chosen) {
  if (chosen && keys.includes(chosen)) return chosen
  return keys.find(k => k.endsWith('::default') && !k.startsWith('local::'))
    || keys.find(k => k.endsWith('::default'))
    || keys[0] || ''
}

/** "192.168.0.210:9119" reads better as "192.168.0.210". */
const shortSource = label => (label || '').replace(/:\d+$/, '')

const css = featured => `
:root {
  --bh-bg: #1e1d1d;
  --bh-raised: #191919;
  --bh-fill: #ffffff14;
  --bh-hover: #ffffff0f;
  --bh-line: #383836;
  --bh-rim: #ffffff14;
  --bh-text: #e6e5e3;
  --bh-soft: #e5e5e3b3;
  --bh-muted: #e6e5e3a5;
  --bh-faint: #e5e5e377;
  --bh-bot: #10a05b;
  --bh-ease: cubic-bezier(0.2, 0, 0, 1);
  --bh-expo: cubic-bezier(0.22, 1, 0.36, 1);
  --bh-shadow-menu: 0 2px 6px #0000004d, 0 8px 12px #00000040;
  --bh-shadow-card: 0 0 0 0.5px #ffffff14, 0 2px 8px #0000002e;
}

/* ---------- palette: Hermes theme seeds set to the same monochrome ----------
   Hermes paints these inline on <html>; !important wins over that, so every
   surface the plugin doesn't touch by hand (dialogs, settings, switches,
   primary buttons, focus rings) loses the theme's accent colour too. */
html.dark {
  --theme-foreground: #e6e5e3 !important; --theme-primary: #e6e5e3 !important; --theme-warm: #e6e5e3 !important;
  --theme-midground: #e6e5e3 !important; --theme-secondary: #2a2a29 !important; --theme-accent-soft: #2a2a29 !important;
  --theme-background-seed: #1e1d1d !important; --theme-sidebar-seed: #1e1d1d !important; --theme-card-seed: #191919 !important;
  --theme-elevated-seed: #191919 !important; --theme-bubble-seed: #2a2a29 !important;
  --theme-neutral-chrome: #1e1d1d !important; --theme-neutral-sidebar: #1e1d1d !important; --theme-neutral-card: #191919 !important;
  --theme-mix-chrome: 100% !important; --theme-mix-sidebar: 100% !important; --theme-mix-card: 100% !important;
  --theme-mix-elevated: 100% !important; --theme-mix-bubble: 100% !important;
  --dt-primary-foreground: #1e1d1d !important; --dt-primary-solid: #e6e5e3 !important; --dt-primary-solid-foreground: #1e1d1d !important;
  --dt-ring: #4b4b47 !important; --dt-composer-ring: #4b4b47 !important; --dt-border: #383836 !important; --dt-input: #383836 !important;
  --dt-sidebar-border: #383836 !important; --dt-user-bubble-border: transparent !important; --dt-midground-foreground: #1e1d1d !important;
  --ui-selection-background: #e6e5e340 !important;
}

/* ---------- shape: soft corners and roomier text everywhere ---------- */
:root, html.dark { --radius-scalar: 1.4 !important; --radius: 1rem !important; }
[data-slot='button'], [data-slot='tooltip-trigger'][data-variant],
[data-slot='dropdown-menu-trigger'][data-variant] { border-radius: 9999px !important; }
[data-slot='button'][data-size='icon'], [data-slot='button'][data-size^='icon-'] { border-radius: 9999px !important; }
[data-slot='input'], [data-slot='textarea'], [data-slot='select-trigger'], textarea, input[type='text'], input[type='search'], input[type='number'] {
  border-radius: 12px !important;
}
[data-slot='dropdown-menu-content'], [data-slot='context-menu-content'], [data-slot='select-content'],
[data-slot='popover-content'], [data-slot='command'], [role='menu'], [role='listbox'] {
  border-radius: 20px !important; padding: 8px !important; border: 1px solid var(--bh-rim) !important;
  background: var(--bh-raised) !important; box-shadow: var(--bh-shadow-menu) !important;
}
[data-slot='dropdown-menu-item'], [data-slot='context-menu-item'], [data-slot='select-item'], [role='menuitem'], [role='option'] {
  border-radius: 12px !important; min-height: 32px; padding: 6px 8px !important; font-size: 0.875rem !important; letter-spacing: 0.1px;
  transition: background-color 120ms var(--bh-ease), color 120ms var(--bh-ease) !important;
}
:is([data-slot='dropdown-menu-item'], [data-slot='context-menu-item'], [data-slot='select-item'], [role='menuitem'], [role='option']):is(:hover, [data-highlighted]) { background: var(--bh-hover) !important; }
[data-slot='dropdown-menu-separator'], [data-slot='context-menu-separator'] { margin: 4px 6px !important; background: var(--bh-hover) !important; }
[data-slot='dialog-content'], [role='dialog'], [role='alertdialog'] {
  border-radius: 24px !important; border: 1px solid var(--bh-rim) !important; background: var(--bh-raised) !important;
  box-shadow: 0 12px 40px #0000008c, 0 2px 8px #00000059 !important;
}
[role='alertdialog'] { border-radius: 20px !important; }
[data-slot='dialog-content'] > div.p-4 { padding: 22px 24px 20px !important; gap: 16px !important; }
[data-slot='dialog-title'] { font-size: 1.0625rem !important; line-height: 24px !important; font-weight: 600 !important; letter-spacing: 0 !important; }
[data-slot='dialog-description'] { font-size: 0.8125rem !important; line-height: 18px !important; color: var(--bh-muted) !important; }
[data-slot='dialog-content'] label { font-size: 0.8125rem !important; color: var(--bh-soft) !important; }
[data-slot='dialog-content'] [data-slot='textarea'], [data-slot='dialog-content'] textarea { font-size: 0.875rem !important; line-height: 20px !important; padding: 10px 12px !important; }
[data-slot='dialog-content'] .text-xs { font-size: 0.8125rem !important; line-height: 18px; }
[data-slot='dialog-content'] .border.rounded-md:not(button) { border-color: transparent !important; background: var(--bh-hover) !important; border-radius: 12px !important; }
[data-slot='dialog-footer'] { gap: 8px !important; padding-top: 4px; }
[data-slot='dialog-footer'] button { height: 36px !important; padding: 0 16px !important; border-radius: 9999px !important; font-size: 0.875rem !important; }
[data-slot='dialog-content'] > button[class*='absolute'], [data-slot='dialog-content'] > div > button[class*='absolute'] { border-radius: 9999px !important; }
/* Menu section titles and footnotes. */
[data-slot='dropdown-menu-label'], [data-slot='context-menu-label'] {
  text-transform: none !important; letter-spacing: 0 !important; font-size: 0.75rem !important; font-weight: 500 !important;
  color: var(--bh-faint) !important; padding: 6px 8px 4px !important;
}
:is([data-slot='dropdown-menu-checkbox-item'], [data-slot='context-menu-checkbox-item'], [data-slot='dropdown-menu-radio-item'], [data-slot='context-menu-radio-item']) {
  border-radius: 12px !important; min-height: 32px; font-size: 0.875rem !important;
}
:is([data-slot='dropdown-menu-checkbox-item'], [data-slot='context-menu-checkbox-item'], [data-slot='dropdown-menu-radio-item'], [data-slot='context-menu-radio-item']):is(:hover, [data-highlighted]) { background: var(--bh-hover) !important; }
[data-slot='dialog-overlay'], [data-slot='alert-dialog-overlay'] { background: #06060680 !important; backdrop-filter: none !important; }
[data-slot='tooltip-content'], [role='tooltip'] {
  border-radius: 10px !important; padding: 6px 12px !important; font-size: 0.875rem !important; line-height: 20px !important;
  background: var(--bh-raised) !important; color: var(--bh-text) !important; border: 0 !important;
  box-shadow: 0 4px 16px #00000066, 0 1px 3px #0000004d !important;
}
[data-slot='tooltip-content'] kbd, [role='tooltip'] kbd { border-radius: 4px !important; background: var(--bh-hover) !important; color: var(--bh-muted) !important; }
[data-slot='tabs-list'], [role='tablist'][data-slot] { border-radius: 9999px !important; }
[data-slot='tabs-trigger'], [role='tab'][data-slot='tabs-trigger'] { border-radius: 9999px !important; }
[data-slot='sidebar-menu-button'], [data-sidebar='menu-button'], [data-sidebar='menu-sub-button'] {
  border-radius: 10px !important; font-size: 0.875rem !important; min-height: 32px;
}
[data-slot='card'], [data-slot='card-stack'] > * { border-radius: 16px !important; }
kbd, [data-slot='kbd'] { border-radius: 6px !important; }
/* Hard-coded tiny corners (2.5-6px) across the app. */
[class~='rounded-[2px]'], [class~='rounded-[2.5px]'], [class~='rounded-[3px]'], [class~='rounded-[4px]'], [class~='rounded-sm'] { border-radius: 8px !important; }
[class~='rounded-[5px]'], [class~='rounded-[6px]'], [class~='rounded'] { border-radius: 11px !important; }
[data-slot='input'], [data-slot='textarea'], [data-slot='select-trigger'], .desktop-input-chrome {
  background: var(--bh-raised) !important; border-color: var(--bh-rim) !important;
  transition: border-color 120ms cubic-bezier(0, 0, 0, 1) !important;
}
:is([data-slot='input'], [data-slot='textarea'], [data-slot='select-trigger'], .desktop-input-chrome):focus-within { border-color: #4b4b47 !important; }
[data-slot='input'], [data-slot='select-trigger'] { min-height: 34px; padding-inline: 12px !important; font-size: 0.875rem !important; }

/* ---------- shell ---------- */
/* Hermes's status bar (sign-in, folder, cache, versions) is developer
   chrome; it goes while a bot chat is on screen. */
body:has(.bh-main) footer[data-slot='statusbar'] { display: none !important; }
[aria-label='App controls'] [aria-label='Layout editor'],
[aria-label='App controls'] [aria-label='Open settings'] { display: none !important; }
.bh-hidden { display: none !important; }
.bh-side, .bh-main, .bh-main [data-slot='composer-bounds'] { background: var(--bh-bg) !important; }
/* The last message sits a short step above the composer, not a screen-edge's worth. */
.bh-main [data-slot='aui_thread-viewport'] { --thread-last-message-clearance: calc(var(--composer-measured-height) - 8px) !important; }
.bh-side { border-right: 1px solid var(--bh-line); }
/* Both zones lose their tab strips, unless something else opened there
   (a terminal, a second chat): then the strip is the way back. */
.bh-side:not(.bh-tabs) > [data-panel-header] { display: none !important; }
.bh-main:not(.bh-tabs) > [data-panel-header] { display: none !important; }
.bh-tabs > .bh-drag { display: none; }
/* When the strip shows, it is one quiet 48px bar: pill tabs on the left and,
   in the chat area, the bot's name pill on the right instead of floating
   over the tabs. */
.bh-tabs > [data-panel-header] { height: 48px !important; align-items: center; background: var(--bh-bg) !important; border: 0 !important; }
.bh-tabs > [data-panel-header] [data-zone-tabstrip] { height: 100%; align-items: center; padding-left: 10px; background: transparent !important; }
.bh-tabs > [data-panel-header] [role='tablist'] { align-items: center; gap: 4px; height: 100%; }
.bh-tabs > [data-panel-header] [data-slot='pane-tab'] {
  height: 32px !important; border: 0 !important; border-radius: 9999px !important; padding: 0 6px !important;
  background: transparent !important; color: var(--bh-muted) !important;
  font-size: 0.8125rem !important; font-weight: 500 !important; box-shadow: none !important;
  transition: background-color 120ms var(--bh-ease), color 120ms var(--bh-ease) !important;
}
.bh-tabs > [data-panel-header] [data-slot='pane-tab']::before, .bh-tabs > [data-panel-header] [data-slot='pane-tab']::after { display: none !important; }
.bh-tabs > [data-panel-header] [data-slot='pane-tab'] .uppercase { text-transform: none !important; letter-spacing: 0 !important; }
.bh-tabs > [data-panel-header] [data-slot='pane-tab']:hover { background: var(--bh-hover) !important; color: var(--bh-text) !important; }
.bh-tabs > [data-panel-header] [data-slot='pane-tab'][data-active='true'] { background: var(--bh-fill) !important; color: var(--bh-text) !important; }
.bh-tabs > [data-panel-header] [data-slot='pane-tab'] .pane-tab-content > span:has(.tab-key-hint-icon) { display: none !important; }
/* Only the open tab shows its close button, with room kept for it so a
   short name never hides underneath. */
.bh-tabs > [data-panel-header] [data-slot='pane-tab'][data-closeable][data-active='true'] { padding-right: 28px !important; }
.bh-tabs > [data-panel-header] [data-slot='pane-tab']:not([data-active='true']) > span.absolute { display: none !important; }
.bh-tabs > [data-panel-header] [data-slot='pane-tab'][data-closeable]:hover > .pane-tab-content { -webkit-mask-image: none !important; mask-image: none !important; }
.bh-tabs > [data-panel-header] [data-slot='pane-tab'] > span.absolute { right: 4px !important; align-items: center !important; }
.bh-tabs > [data-panel-header] [data-slot='pane-tab'][data-active='true'] > span.absolute { opacity: 1 !important; pointer-events: auto !important; }
.bh-tabs > [data-panel-header] [data-slot='pane-tab'] button[aria-label='Close'] {
  width: 22px !important; height: 22px !important; border-radius: 9999px !important; background: transparent !important; color: var(--bh-muted) !important;
}
.bh-tabs > [data-panel-header] [data-slot='pane-tab'] button[aria-label='Close']:hover { background: var(--bh-fill) !important; color: var(--bh-text) !important; }
.bh-tabs > [data-panel-header] button[aria-label='New session tab'] {
  width: 28px !important; height: 28px !important; margin-left: 2px; border-radius: 9999px !important; color: var(--bh-muted) !important;
}
.bh-tabs > [data-panel-header] button[aria-label='New session tab']:hover { background: var(--bh-hover) !important; color: var(--bh-text) !important; }
.bh-main.bh-tabs > [data-panel-header] [data-zone-tabstrip] { padding-right: 180px; }
.bh-main.bh-tabs > #${PILL_ID} {
  top: 6px; left: auto; right: calc(12px + var(--panel-titlebar-right, 0px)); transform: none; height: 36px;
}
.bh-main.bh-tabs > #${PILL_ID}:active { transform: scale(0.97); }
.bh-main.bh-tabs [data-slot='aui_thread-content'] { padding-top: 16px; }

/* A bot's screen in its own tab: a plain toolbar over a rounded frame. */
.bh-main div:has(> [data-remote-screen]) {
  margin: 0 12px 12px; border-radius: 16px; overflow: hidden;
}
.bh-main div:has(> div > [data-remote-screen]) > div.border-b {
  border: 0 !important; min-height: 44px; padding: 0 12px 0 16px !important; gap: 10px !important;
  font-size: 0.8125rem !important; color: var(--bh-text);
}
.bh-main div:has(> div > [data-remote-screen]) > div.border-b > i.codicon-device-desktop { display: none; }
.bh-main div:has(> div > [data-remote-screen]) > div.border-b > span.font-medium { font-weight: 500 !important; }
.bh-main div:has(> div > [data-remote-screen]) > div.border-b > span.text-muted-foreground { color: var(--bh-faint) !important; }
.bh-main div:has(> div > [data-remote-screen]) > div.border-b > span.rounded { background: none !important; padding: 0 !important; color: var(--bh-muted) !important; }
.bh-main div:has(> div > [data-remote-screen]) > div.border-b button {
  height: 30px !important; border-radius: 9999px !important; font-size: 0.8125rem !important;
}
.bh-main div:has(> div > [data-remote-screen]) > div.border-b button[data-slot='button'] { padding: 0 14px !important; }
.bh-main div:has(> div > [data-remote-screen]) > div.border-b button[data-slot='button'] > i { display: none; }
.bh-main div:has(> div > [data-remote-screen]) > div.border-b button[aria-label] { width: 30px !important; padding: 0 !important; color: var(--bh-muted) !important; }
.bh-main div:has(> div > [data-remote-screen]) > div.border-b button[aria-label]:hover { background: var(--bh-hover) !important; color: var(--bh-text) !important; }

/* ---------- sidebar ---------- */
.bh-pane { position: relative; background: var(--bh-bg); padding-top: 52px; }
/* Stock header row: only its "+" stays, as a round button top-right. */
.bh-pane > div:first-child { position: absolute; top: 8px; right: calc(12px + var(--panel-titlebar-right, 0px)); z-index: 3; padding: 0 !important; }
.bh-pane > div:first-child > span,
.bh-pane > div:first-child button:not([aria-label='New bot or group chat']) { display: none !important; }
.bh-pane > div:first-child button[aria-label='New bot or group chat'],
#${SEARCH_ID} {
  width: 34px !important; height: 34px !important; border-radius: 9999px !important;
  background: var(--bh-fill) !important; color: var(--bh-text) !important;
  display: grid; place-items: center; border: 0; cursor: pointer; font-size: 15px;
}
.bh-pane > div:first-child button[aria-label='New bot or group chat']:hover, #${SEARCH_ID}:hover { background: #ffffff21 !important; }
#${SEARCH_ID} { position: absolute; top: 8px; right: calc(54px + var(--panel-titlebar-right, 0px)); z-index: 3; }
/* Stock search row shows only when opened from the round button. */
.bh-pane > .bh-search-row { display: none !important; }
.bh-pane.bh-search-open > .bh-search-row { display: flex !important; padding: 0 14px 8px !important; }
.bh-pane.bh-search-open > .bh-search-row > * { opacity: 1 !important; }

[data-slot='bots-roster'] > div { gap: 2px !important; padding: 0 12px 12px !important; }
[data-slot='bots-roster'] [data-roster-key] {
  gap: 12px !important; padding: 9px 10px !important; border-radius: 12px !important;
}
[data-slot='bots-roster'] [data-roster-key]:hover { background: var(--bh-hover) !important; }
[data-slot='bots-roster'] [data-roster-key].bh-active { background: var(--bh-fill) !important; }
[data-slot='bots-roster'] [data-roster-key] > div:first-child :is(svg, img) { width: 40px !important; height: 40px !important; }
[data-slot='bots-roster'] [data-roster-key] .truncate.font-medium { font-size: 0.9375rem !important; line-height: 22px; font-weight: 500 !important; color: var(--bh-soft); transition: color 120ms var(--bh-ease); }
[data-slot='bots-roster'] [data-roster-key]:is(:hover, .bh-active) .truncate.font-medium { color: var(--bh-text); }
[data-slot='bots-roster'] [data-roster-key] .text-xs { font-size: 0.8125rem !important; color: var(--bh-faint) !important; }
/* Hovering a bot is just the hover: no tooltip over its name. */
[data-slot='bots-roster'] [data-roster-key] :is(span, i)[data-state] { pointer-events: none; }
[data-slot='bots-roster'] [data-roster-key] .grid.size-3\\.5,
[data-slot='bots-roster'] [data-roster-key] > div:last-child > div:first-child > span:last-child,
[data-slot='bots-roster'] [data-roster-key] .font-mono { display: none !important; }

/* Each bot's own state, whichever one is open: working dots in place of the
   avatar, a bounce when it finishes, and a dot while a reply is unread. */
[data-slot='bots-roster'] [data-roster-key] > div:first-child { position: relative; }
[data-slot='bots-roster'] [data-roster-key] > div:first-child > :not(.bh-rowdots) { transition: opacity 0.2s var(--bh-ease), transform 0.3s var(--bh-expo); }
[data-slot='bots-roster'] [data-roster-key][data-bh-state='run'] > div:first-child > :not(.bh-rowdots) { opacity: 0; transform: scale(0.5); }
[data-slot='bots-roster'] [data-roster-key].bh-ran > div:first-child > :not(.bh-rowdots) { animation: bh-wiggle 0.6s var(--bh-expo); }
.bh-rowdots {
  position: absolute; inset: 0; display: flex; align-items: center; justify-content: center; gap: 3px; pointer-events: none;
  opacity: 0; transform: scale(0.5); transition: opacity 0.2s var(--bh-ease), transform 0.3s var(--bh-expo);
}
.bh-rowdots i { width: 6px; height: 6px; border-radius: 9999px; background: var(--bh-row, var(--bh-text)); }
[data-bh-state='run'] .bh-rowdots { opacity: 1; transform: none; }
[data-bh-state='run'] .bh-rowdots i { animation: bh-dot 1.2s infinite ease-in-out; }
[data-bh-state='run'] .bh-rowdots i:nth-child(2) { animation-delay: 0.15s; }
[data-bh-state='run'] .bh-rowdots i:nth-child(3) { animation-delay: 0.3s; }
[data-slot='bots-roster'] [data-roster-key][data-bh-state='new'] .truncate.font-medium { color: var(--bh-text); }
[data-slot='bots-roster'] [data-roster-key][data-bh-state='new'] .text-xs { color: var(--bh-muted) !important; }
[data-slot='bots-roster'] [data-roster-key][data-bh-state='new']::after {
  content: ''; flex: none; width: 8px; height: 8px; border-radius: 9999px; background: var(--bh-row, var(--bh-text));
  animation: bh-pop 0.2s var(--bh-expo);
}

/* Bots from several sources (this device, gateways) form one list. */
.bh-section, .bh-section > .grid { display: contents !important; }
.bh-section > .bh-section-head { display: none !important; }
[data-slot='bots-roster'] [data-bh-source]::after {
  content: ' · ' attr(data-bh-source); font-weight: 400; color: var(--bh-muted);
}
[data-slot='bots-roster'] [data-roster-key='${featured}'] [data-bh-source]::after { content: none; }

/* Featured bot: a small card with the avatar and name. */
[data-slot='bots-roster'] [data-roster-key='${featured}'][data-roster-key] {
  order: -1; flex-direction: column !important; justify-content: center !important;
  width: 112px !important; justify-self: center; margin: 4px auto 16px;
  gap: 8px !important; padding: 12px 6px 10px !important;
  background: transparent !important; border-radius: 16px !important;
}
[data-slot='bots-roster'] [data-roster-key='${featured}'][data-roster-key]:hover { background: var(--bh-hover) !important; }
[data-slot='bots-roster'] [data-roster-key='${featured}'][data-roster-key].bh-active { background: var(--bh-fill) !important; }
[data-slot='bots-roster'] [data-roster-key='${featured}'] > div:first-child :is(svg, img) { width: 64px !important; height: 64px !important; }
[data-slot='bots-roster'] [data-roster-key='${featured}'] > div:last-child { flex: none !important; width: 100%; text-align: center; }
[data-slot='bots-roster'] [data-roster-key='${featured}'] > div:last-child > div:first-child { justify-content: center !important; }
[data-slot='bots-roster'] [data-roster-key='${featured}'] > div:last-child > div:last-child { display: none !important; }
[data-slot='bots-roster'] [data-roster-key='${featured}'] .truncate.font-medium { font-size: 0.8125rem !important; font-weight: 500 !important; }
[data-slot='bots-roster'] [data-roster-key='${featured}'] .bh-rowdots { gap: 5px; }
[data-slot='bots-roster'] [data-roster-key='${featured}'] .bh-rowdots i { width: 9px; height: 9px; }
[data-slot='bots-roster'] [data-roster-key='${featured}'][data-roster-key] { position: relative; }
[data-slot='bots-roster'] [data-roster-key='${featured}'][data-bh-state='new']::after { position: absolute; top: 14px; right: 20px; }

/* Footer */
#${FOOTER_ID} { display: flex; align-items: center; gap: 10px; padding: 12px 16px 14px; background: var(--bh-bg); }
#${FOOTER_ID} .bh-avatar {
  width: 36px; height: 36px; border-radius: 9999px; display: grid; place-items: center;
  background: var(--bh-fill); color: var(--bh-text); font-size: 0.875rem; font-weight: 600;
}
#${FOOTER_ID} .bh-name { flex: 1; min-width: 0; font-size: 0.9375rem; font-weight: 500; color: var(--bh-text); overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
#${FOOTER_ID} button {
  width: 36px; height: 36px; border-radius: 9999px; display: grid; place-items: center;
  background: var(--bh-raised); color: var(--bh-muted); border: 1px solid var(--bh-rim); cursor: pointer;
}
#${FOOTER_ID} button:hover { background: var(--bh-fill); color: var(--bh-text); }

/* ---------- chat ---------- */
/* Floating bot name at the top of the conversation. */
#${PILL_ID} {
  position: absolute; top: 8px; left: 50%; transform: translateX(-50%); z-index: 45;
  display: flex; align-items: center; gap: 8px; height: 40px; padding: 1px 14px 1px 8px;
  background: var(--bh-raised); border: 0; border-radius: 9999px; white-space: nowrap;
  font-size: 0.9375rem; line-height: 22px; font-weight: 500; color: var(--bh-text); cursor: pointer;
  box-shadow: inset 0 0 0 0.5px #ffffff2e, inset 0 0 0 0.5px #00000038, inset 0 0.5px 0 #ffffff38, 0 2px 8px #0000002e;
}
#${PILL_ID}:hover {
  box-shadow: inset 0 0 0 40px var(--bh-hover), inset 0 0 0 0.5px #ffffff2e, inset 0 0 0 0.5px #00000038, inset 0 0.5px 0 #ffffff38, 0 2px 8px #0000002e;
}

/* Switches: monochrome, light track when on. */
[data-slot='switch'] { border: 0 !important; box-shadow: none !important; background: #ffffff24 !important; }
[data-slot='switch'][data-state='checked'] { background: var(--bh-text) !important; }
[data-slot='switch'] > [data-slot='switch-thumb'] { background: var(--bh-text) !important; box-shadow: 0 1px 2px #0000004d !important; }
[data-slot='switch'][data-state='checked'] > [data-slot='switch-thumb'] { background: var(--bh-bg) !important; }
[data-slot='switch']:disabled { opacity: 0.4 !important; }

/* Bot info panel (the Routines pane, opened from the name pill). */
.bh-info, .bh-info [data-tree-group] { background: var(--bh-raised) !important; }
.bh-info { border-left: 1px solid var(--bh-line); }
/* Sidebar on the right (Swap sidebar sides): borders follow. */
.bh-flipped .bh-side { border-right: 0; border-left: 1px solid var(--bh-line); }
.bh-flipped .bh-info { border-left: 0; border-right: 1px solid var(--bh-line); }
.bh-info { flex: 0 1 320px !important; min-width: 280px !important; }
.bh-aside-off { display: none !important; }
/* The pane headers are hidden, and in Desktop they were what you dragged the
   window by. A thin strip along the top of each pane takes their place, clear
   of the window controls; the buttons on it stay clickable. */
.bh-drag {
  position: absolute; top: 0; left: var(--panel-titlebar-left, 0px); right: var(--panel-titlebar-right, 0px);
  height: 48px; z-index: 2; pointer-events: none; -webkit-app-region: drag; app-region: drag;
}
#${PILL_ID}, #${SEARCH_ID}, .bh-pane > div:first-child button, .bh-info button[aria-label='Minimize'] { -webkit-app-region: no-drag; app-region: no-drag; }
.bh-grow { flex-grow: 1 !important; }
.bh-info [data-zone-tabstrip] [role='tablist'] { visibility: hidden; }
.bh-info [data-panel-header], .bh-info [data-zone-tabstrip], .bh-info [data-zone-tabstrip] * { background: transparent !important; }
/* The panel's minimize control reads as a round close button. */
.bh-info button[aria-label='Minimize'] {
  position: absolute; top: 12px; right: calc(12px + var(--panel-titlebar-right, 0px)); z-index: 5; width: 28px !important; height: 28px !important;
  border-radius: 8px !important; background: transparent !important; color: var(--bh-muted) !important;
}
.bh-info button[aria-label='Minimize']:hover { background: var(--bh-hover) !important; color: var(--bh-text) !important; }
.bh-info button[aria-label='Minimize'], .bh-info button[aria-label='Minimize'] * { opacity: 1 !important; visibility: visible !important; }
.bh-info button[aria-label='Minimize'] i { font-size: 14px !important; }
.bh-info button[aria-label='Minimize'] i::before { content: '\\ea76' !important; }
.bh-panel { padding: 4px 16px 20px; gap: 0; }
.bh-panel > * { margin: 0 !important; }
.bh-panel > .bh-head { order: 0; }
.bh-panel > .bh-label-computer { order: 1; }
.bh-panel > .bh-screen { order: 2; }
.bh-panel > .bh-label-reasoning { order: 3; }
.bh-panel > .bh-effort { order: 4; }
.bh-panel > .bh-label-routines { order: 5; }
.bh-panel > .bh-jobs { order: 6; }
.bh-head {
  position: relative; flex-direction: column; gap: 12px !important;
  padding: 28px 0 20px !important; text-align: center;
}
.bh-head > :is(svg, img), .bh-head > :first-child :is(svg, img) { width: 96px !important; height: 96px !important; }
.bh-head > div { flex: none !important; width: 100%; }
.bh-head > div > div:first-child { flex-direction: column; align-items: center !important; gap: 2px !important; justify-content: center; }
.bh-head > div > div:first-child > div { font-size: 1.0625rem !important; font-weight: 600 !important; line-height: 24px; color: var(--bh-text); max-width: 100%; }
.bh-head > div > div:first-child > span { font-family: inherit !important; font-size: 0.8125rem !important; line-height: 18px; color: var(--bh-muted) !important; }
.bh-head > div > div:last-child { display: none; }
.bh-head > button { display: none !important; }
.bh-label { font-size: 0.8125rem; line-height: 18px; color: var(--bh-muted); padding: 0 12px 8px; min-height: 26px; display: flex; align-items: center; justify-content: space-between; }
.bh-label button {
  width: 24px; height: 24px; margin-right: -6px; border-radius: 6px; display: grid; place-items: center;
  background: transparent; color: var(--bh-muted); border: 0; cursor: pointer; font-size: 17px; line-height: 1;
}
.bh-label button:hover { background: var(--bh-hover); color: var(--bh-text); }
.bh-panel > .bh-effort {
  display: flex; gap: 2px; padding: 4px; margin: 0 0 20px !important;
  background: var(--bh-hover); border-radius: 9999px;
}
.bh-effort button {
  flex: 1 1 0; min-width: 0; height: 30px; border: 0; border-radius: 9999px; background: transparent; cursor: pointer;
  font: inherit; font-size: 0.8125rem; font-weight: 500; color: var(--bh-muted);
  transition: background-color 150ms var(--bh-ease), color 150ms var(--bh-ease);
}
.bh-effort button:hover { color: var(--bh-text); }
.bh-effort button[aria-checked='true'] { background: #ffffff24; color: var(--bh-text); }
.bh-effort button:active { transform: scale(0.97); }
/* The effort menu the panel drives stays out of sight. */
html.bh-proxy [data-radix-popper-content-wrapper]:has([data-slot='dropdown-menu-content']) { opacity: 0 !important; pointer-events: none !important; }
.bh-screen { padding: 0 0 20px !important; }
.bh-screen > button {
  border-radius: 16px !important; aspect-ratio: auto !important; height: 112px !important;
  border: 0 !important; background: var(--bh-hover) !important;
}
.bh-screen > button > span:first-child { background: none !important; }
.bh-screen > button > span:first-child > i { font-size: 28px !important; color: var(--bh-faint) !important; }
.bh-screen > button > span:last-child { background: none !important; padding: 0 12px 12px 14px !important; gap: 10px !important; color: var(--bh-text) !important; }
.bh-screen > button > span:last-child > span:first-child { width: 8px !important; height: 8px !important; }
.bh-screen > button > span:last-child > span.rounded-full:first-child.bg-white\/40 { background: var(--bh-faint) !important; }
.bh-screen > button .min-w-0 > * { font-size: 0.875rem !important; line-height: 18px; font-weight: 500 !important; }
.bh-screen > button .min-w-0 > * + * { font-size: 0.8125rem !important; font-weight: 400 !important; color: var(--bh-muted) !important; }
.bh-screen > button span.rounded-md {
  border-radius: 9999px !important; height: 30px; padding: 0 14px !important; font-size: 0.8125rem !important;
  background: var(--bh-fill) !important; color: var(--bh-text) !important; backdrop-filter: none !important;
}
.bh-screen > button:hover span.rounded-md { background: #ffffff21 !important; }
.bh-screen > button span.rounded-md > i { display: none !important; }
/* Screen off: a compact row instead of an empty picture frame. */
.bh-screen > button:not(:has(img, video, canvas)) { height: 64px !important; }
.bh-screen > button:not(:has(img, video, canvas)) > span:first-child { display: none !important; }
.bh-screen > button:not(:has(img, video, canvas)) > span:last-child { top: 0 !important; padding: 0 12px 0 16px !important; }
/* A live screen: the picture on top, the caption and button below it. */
.bh-screen > button:has(img, video, canvas) { height: auto !important; display: flex !important; flex-direction: column; padding: 6px !important; }
.bh-screen > button > :is(img, video, canvas) {
  position: static !important; width: 100% !important; height: auto !important; aspect-ratio: 16 / 10; object-fit: cover;
  border-radius: 11px; background: #000;
}
.bh-screen > button:has(img, video, canvas) > span:last-child { position: relative !important; inset: auto !important; padding: 10px 6px 4px 8px !important; }
.bh-panel > .border-t { display: none !important; }
.bh-jobs { flex: none !important; padding: 0 !important; }
.bh-jobs > div.grid { padding: 0 !important; gap: 8px !important; }
.bh-jobs > div.grid > div {
  border: 0 !important; border-radius: 16px !important; background: var(--bh-hover) !important;
  padding: 12px 12px 12px 14px !important; gap: 6px !important; transition: background-color 150ms var(--bh-ease) !important;
}
.bh-jobs > div.grid > div:hover { background: var(--bh-fill) !important; }
.bh-jobs [data-slot='row-button'] { gap: 8px !important; }
.bh-jobs [data-slot='row-button'] > span:last-child { font-size: 0.875rem !important; font-weight: 500 !important; color: var(--bh-text) !important; }
.bh-jobs [data-slot='row-button'] > span:first-child { width: 7px !important; height: 7px !important; }
.bh-jobs > div.grid > div:not(:hover):not(:focus-within) button[aria-label='Delete'] { display: none !important; }
.bh-jobs button[aria-label='Delete'] { width: 24px !important; height: 24px !important; border-radius: 9999px !important; color: var(--bh-muted) !important; }
.bh-jobs button[aria-label='Delete']:hover { background: var(--bh-fill) !important; color: var(--bh-text) !important; }
.bh-jobs > div.grid > div > div:last-child { padding-left: 15px !important; column-gap: 8px !important; }
.bh-jobs > div.grid > div > div:last-child > span {
  border: 0 !important; padding: 0 !important; border-radius: 0 !important;
  font-size: 0.8125rem !important; color: var(--bh-muted) !important;
}
.bh-jobs > div.grid > div > div:last-child > span > i { display: none !important; }
.bh-jobs > div.grid > div > div:last-child > span.ml-auto { color: var(--bh-faint) !important; }
.bh-jobs-empty {
  place-items: stretch !important; padding: 14px 16px 16px !important; background: var(--bh-hover);
  border: 0; border-radius: 16px; text-align: left !important;
}
.bh-jobs-empty > div { align-items: flex-start !important; gap: 4px !important; }
.bh-jobs-empty i.codicon-watch { display: none; }
.bh-jobs-empty p:first-of-type { font-size: 0.875rem !important; font-weight: 500 !important; color: var(--bh-text) !important; }
.bh-jobs-empty p + p { font-size: 0.8125rem !important; line-height: 18px !important; color: var(--bh-muted) !important; max-width: none !important; text-wrap: pretty; }
.bh-jobs-empty > div > div { margin-top: 8px !important; }
.bh-jobs-empty button { height: 32px !important; padding: 0 14px !important; border-radius: 9999px !important; font-size: 0.8125rem !important; background: var(--bh-fill) !important; color: var(--bh-text) !important; }
.bh-jobs-empty button:hover { background: #ffffff21 !important; }

/* No sidebar hide button on desktop widths; narrow windows keep it. */
@media (min-width: 900px) {
  [aria-label='Hide sidebar'], [aria-label='Show sidebar'] { display: none !important; }
}
#${PILL_ID} :is(svg, img) { width: 24px !important; height: 24px !important; flex: none; }
#${PILL_ID}:empty { display: none; }

.bh-main [data-slot='aui_thread-content'] { max-width: 764px !important; padding-top: 56px; }

/* Working-out stays out of the chat. */
.bh-main [data-slot='tool-block'],
.bh-main [data-slot='aui_thinking-disclosure'],
.bh-main [data-slot='aui_changed-files'],
.bh-main [data-slot='aui_msg-actions'],
.bh-main [data-slot='aui_turn-duration'],
.bh-main [data-slot='thread-timeline'],
.bh-main [data-slot='aui_user-bubble-actions'] [data-slot='popover-anchor'] > div.absolute { display: none !important; }

/* Your messages scroll away like the rest; the top edge fades instead. */
.bh-main [data-slot='aui_user-message-root'] {
  position: relative !important; top: auto !important; z-index: auto !important;
  margin-inline: 0 !important; width: 100% !important; background: none !important;
}
.bh-main [data-slot='aui_user-message-root']::before,
.bh-main [data-slot='aui_user-message-root']::after { display: none !important; }
.bh-main [data-slot='aui_user-message-root'] .sticky-human-clamp { -webkit-line-clamp: unset !important; max-height: none !important; -webkit-mask-image: none !important; mask-image: none !important; overflow: visible !important; }
/* Long messages: seven lines, then "Show more". */
.bh-main .bh-long { position: relative; }
.bh-main [data-slot='aui_user-message-root'] .bh-long > :is(button.composer-human-message, div.composer-human-message[data-selectable-text]) { padding-bottom: 30px !important; }
.bh-main .bh-long:not(.bh-open) .sticky-human-clamp {
  max-height: 154px !important; overflow: hidden !important;
  -webkit-mask-image: linear-gradient(#000 0, #000 calc(100% - 28px), transparent) !important;
  mask-image: linear-gradient(#000 0, #000 calc(100% - 28px), transparent) !important;
}
.bh-more {
  position: absolute; left: 8px; bottom: 6px; z-index: 1; display: inline-flex; align-items: center; gap: 4px;
  height: 20px; padding: 1px 4px 1px 6px; border: 0; border-radius: 6px; background: transparent; cursor: pointer;
  font-size: 0.875rem; line-height: 18px; color: #ffffffb2; transition: background-color 120ms var(--bh-ease), color 120ms var(--bh-ease);
}
.bh-more:hover { background: #ffffff1f; color: #fff; }
.bh-more i { font-size: 12px !important; }
/* The conversation dissolves under the name pill once scrolled. */
.bh-main [data-slot='aui_thread-viewport'].bh-scrolled {
  -webkit-mask-image: linear-gradient(to bottom, transparent 0, #000 56px);
  mask-image: linear-gradient(to bottom, transparent 0, #000 56px);
}

/* Typing: Hermes's timers are replaced by one steady bubble under the chat. */
.bh-main [data-slot='aui_response-loading'],
.bh-main [data-slot='aui_turn-activity'] { display: none !important; }
.bh-typing-row { padding: 2px 0 8px; animation: bh-rise 0.26s var(--bh-expo); }
.bh-typing { display: inline-flex; align-items: center; gap: 6px; height: 36px; padding: 0 4px; font-size: 0.875rem; line-height: 20px; }
.bh-anim { display: grid; place-items: center; width: 20px; height: 20px; }
.bh-anim > * { grid-area: 1 / 1; transition: opacity 0.2s var(--bh-ease), transform 0.3s var(--bh-expo); }
.bh-face :is(svg, img) { width: 20px !important; height: 20px !important; display: block; overflow: visible; }
.bh-face { animation: bh-work 1.1s ease-in-out infinite; }
.bh-typing.bh-thinking .bh-face { opacity: 0; transform: scale(0.5); }
.bh-typing:not(.bh-thinking) .bh-dots { opacity: 0; transform: scale(0.5); }
.bh-dots { display: inline-flex; gap: 2px; }
.bh-dots i { width: 4px; height: 4px; border-radius: 9999px; background: var(--bh-bot); animation: bh-dot 1.2s infinite ease-in-out; }
.bh-dots i:nth-child(2) { animation-delay: 0.15s; }
.bh-dots i:nth-child(3) { animation-delay: 0.3s; }
.bh-status { display: inline-block; white-space: nowrap; color: var(--bh-text); }
/* A bright band sweeps across dimmer text, once a second. */
.bh-status-text {
  display: inline-block; transition: opacity 0.12s var(--bh-ease), filter 0.12s var(--bh-ease);
  -webkit-mask-image: linear-gradient(90deg, #000000a6 0, #000000a6 40%, #000 50%, #000000a6 60%, #000000a6 100%);
  mask-image: linear-gradient(90deg, #000000a6 0, #000000a6 40%, #000 50%, #000000a6 60%, #000000a6 100%);
  -webkit-mask-size: 200% 100%; mask-size: 200% 100%;
  animation: bh-shimmer 1s linear infinite;
}
.bh-status-text.bh-out { opacity: 0; filter: blur(2px); }
@keyframes bh-shimmer { from { -webkit-mask-position: 200% 0; mask-position: 200% 0; } to { -webkit-mask-position: 0 0; mask-position: 0 0; } }
@keyframes bh-dot { 0%, 60%, 100% { opacity: 0.4; transform: translateY(0); } 30% { opacity: 1; transform: translateY(-2px); } }
@keyframes bh-work { 0%, 100% { transform: rotate(0) scale(1, 1); } 25% { transform: rotate(-10deg) scale(1.06, 0.9); } 50% { transform: rotate(0) scale(0.92, 1.06); } 75% { transform: rotate(10deg) scale(1.06, 0.9); } }
@keyframes bh-wiggle { 0% { transform: scale(1); } 30% { transform: scale(1.12, 0.88); } 55% { transform: scale(0.94, 1.08) rotate(-4deg); } 80% { transform: scale(1.02, 0.98) rotate(2deg); } 100% { transform: none; } }
@keyframes bh-rise { from { opacity: 0; transform: translateY(6px); } to { opacity: 1; transform: none; } }
@keyframes bh-pop { from { opacity: 0; transform: scale(0.8); } to { opacity: 1; transform: none; } }
@keyframes bh-in { from { opacity: 0; transform: translateX(8px); } to { opacity: 1; transform: none; } }

/* The open bot's avatar works while it works, and bounces once when it is done. */
html.bh-busy #${PILL_ID} :is(svg, img) { animation: bh-work 1.1s ease-in-out infinite; }
html.bh-done .bh-head :is(svg, img), html.bh-done #${PILL_ID} :is(svg, img) { animation: bh-wiggle 0.6s var(--bh-expo); }

/* The newest message eases in. */
.bh-main [data-slot='aui_message-group'].bh-enter { animation: bh-rise 0.26s var(--bh-expo); }
/* Another bot opened: its chat shows once it sits at the latest message,
   not while it loads and jumps there. */
html.bh-switch .bh-main [data-slot='aui_thread-viewport'],
html.bh-switch .bh-main div[role='status'].inset-0 { opacity: 0 !important; }
html:not(.bh-switch) .bh-main [data-slot='aui_thread-viewport'] { transition: opacity 180ms var(--bh-ease); }
.bh-typing-row.bh-settled { animation: none; }

/* Questions the bot asks (clarify). Answered sets read as a short list inside
   the reply; an open form is one card with its buttons inside. */
.bh-main [data-clarify-settled] { background: none !important; padding: 0 !important; border-radius: 0 !important; gap: 10px !important; margin: 2px 0 10px !important; }
.bh-main [data-clarify-settled] svg { display: none !important; }
.bh-main [data-clarify-settled] .font-medium { font-weight: 500 !important; color: var(--bh-muted); font-size: 0.8125rem; }
.bh-main [data-clarify-settled] [data-clarify-answer] { color: var(--bh-text) !important; font-style: normal !important; }
.bh-main [data-clarify-settled].bh-unanswered { display: none !important; }
.bh-main [data-slot='aui_assistant-message-content'].bh-widget { background: none !important; border: 0 !important; padding: 0 !important; max-width: 100% !important; width: 100% !important; overflow: visible !important; }
.bh-main .bh-widget > form[data-clarify-batch] {
  gap: 12px !important; margin: 0 !important; padding: 16px 12px 12px; border-radius: 24px;
  background: var(--bh-raised); box-shadow: var(--bh-shadow-card); animation: bh-rise 0.26s var(--bh-expo);
}
.bh-main .bh-widget [data-slot='clarify-inline'] { background: none !important; padding: 0 !important; border-radius: 0 !important; gap: 12px !important; }
.bh-main .bh-widget form[data-clarify-batch='1'] [data-slot='clarify-inline'] > div:first-child:not([data-clarify-batch-question]) { display: none !important; }
.bh-main .bh-widget [data-clarify-batch-question] { gap: 8px !important; }
.bh-main .bh-widget [data-clarify-batch-question] > div:first-child { padding: 0 8px; }
.bh-main .bh-widget [data-clarify-batch-question] > div:first-child > span:first-child { font-size: 0.9375rem; line-height: 22px; font-weight: 500 !important; color: var(--bh-text); }
.bh-main .bh-widget [data-clarify-select-mode='single'] { display: none !important; }
.bh-main .bh-widget [data-clarify-select-mode] { border-radius: 9999px !important; padding: 2px 8px !important; font-size: 0.75rem !important; background: var(--bh-hover) !important; }
.bh-main .bh-widget [role='group'] { gap: 2px !important; }
.bh-main .bh-widget [data-choice], .bh-main .bh-widget [role='group'] > label {
  min-height: 44px; align-items: center !important; gap: 12px !important; padding: 8px !important; border-radius: 12px !important;
  font-size: 0.9375rem; line-height: 22px; color: var(--bh-text) !important; background: transparent !important;
  transition: background-color 120ms var(--bh-ease) !important;
}
.bh-main .bh-widget [data-choice]:hover, .bh-main .bh-widget [data-choice][data-highlighted] { background: #ffffff0a !important; }
.bh-main .bh-widget [data-choice][aria-pressed='true'] { background: var(--bh-fill) !important; }
.bh-main .bh-widget [role='group'] kbd {
  width: 28px !important; height: 28px !important; margin: 0 !important; border: 0 !important; border-radius: 6px !important; box-shadow: none !important;
  background: var(--bh-hover) !important; color: var(--bh-muted) !important; font-family: inherit !important; font-size: 0.8125rem !important; font-weight: 500 !important; line-height: 1 !important;
  transition: background-color 120ms var(--bh-ease), color 120ms var(--bh-ease) !important;
}
.bh-main .bh-widget [data-choice][aria-pressed='true'] kbd { background: var(--bh-bot) !important; color: #fff !important; }
.bh-main .bh-widget [role='group'] textarea {
  min-height: 32px !important; padding: 6px 10px !important; border-radius: 10px !important; font-size: 0.875rem !important; line-height: 20px !important;
  background: transparent !important;
}
.bh-main .bh-widget form[data-clarify-batch] > div:last-child { gap: 8px !important; padding-top: 4px; }
.bh-main .bh-widget form[data-clarify-batch] > div:last-child button {
  height: 32px !important; padding: 0 14px !important; border-radius: 9999px !important; font-size: 0.875rem !important; text-decoration: none !important;
  transition: background-color 120ms var(--bh-ease), color 120ms var(--bh-ease), opacity 120ms var(--bh-ease) !important;
}
.bh-main .bh-widget form[data-clarify-batch] > div:last-child button[data-variant='text'] { color: var(--bh-text) !important; }
.bh-main .bh-widget form[data-clarify-batch] > div:last-child button[data-variant='text']:hover { background: var(--bh-hover) !important; }
.bh-main .bh-widget form[data-clarify-batch] > div:last-child button[type='submit'] {
  background: color-mix(in srgb, var(--bh-bot) 16%, transparent) !important; color: var(--bh-bot) !important;
}
.bh-main .bh-widget form[data-clarify-batch] > div:last-child button[type='submit']:hover { background: color-mix(in srgb, var(--bh-bot) 24%, transparent) !important; }
.bh-main .bh-widget form[data-clarify-batch] > div:last-child button[type='submit']:disabled { opacity: 0.4 !important; }

/* Motion for controls: one quiet hover everywhere. */
[data-slot='bots-roster'] [data-roster-key], #${PILL_ID}, #${FOOTER_ID} button, #${SEARCH_ID},
.bh-pane > div:first-child button, .bh-label button, .bh-info button[aria-label='Minimize'] {
  transition: background-color 120ms var(--bh-ease), color 120ms var(--bh-ease), box-shadow 120ms ease, transform 120ms var(--bh-ease), opacity 120ms var(--bh-ease) !important;
}
#${FOOTER_ID} button:active, #${SEARCH_ID}:active, .bh-pane > div:first-child button:active { transform: scale(0.96); }
#${PILL_ID}:active { transform: translateX(-50%) scale(0.97); }
.bh-panel { animation: bh-in 0.26s var(--bh-expo); }

/* Bot replies: soft grey bubbles, left. */
.bh-main [data-slot='aui_assistant-message-content'] {
  width: fit-content; max-width: 80%;
  background: #b1b1b117; border: 0; border-radius: 18px; padding: 7px 12px;
  font-size: 0.9375rem; line-height: 22px;
}
.bh-main [data-slot='aui_assistant-message-content'] > div { padding: 0 !important; }
.bh-main [data-slot='aui_assistant-message-content'] > .aui-md { margin-block: 0 !important; }
.bh-main [data-slot='aui_assistant-message-content'].bh-empty { display: none !important; }
.bh-main [data-slot='aui_assistant-message-content'] a { color: var(--bh-text) !important; font-weight: 500; text-decoration: none !important; }
.bh-main [data-slot='aui_assistant-message-content'] a:hover { text-decoration: underline !important; text-underline-offset: 3px; }
.bh-main [data-slot='aui_assistant-message-content'] pre { border-radius: 12px !important; }

/* Your messages: bubbles in a deeper shade of the bot's colour, right. */
.bh-main [data-slot='aui_user-message-root'] { align-items: flex-end !important; }
.bh-main [data-slot='aui_user-message-root'] .human-message-with-todos-wrapper { align-items: flex-end; }
.bh-main [data-slot='aui_user-message-root'] [data-slot='popover-anchor'] {
  width: fit-content !important; max-width: min(584px, 80%) !important; margin-left: auto;
}
.bh-main [data-slot='aui_user-message-root'] :is(button.composer-human-message, div.composer-human-message[data-selectable-text]) {
  background: color-mix(in srgb, var(--bh-bot) 76%, #000) !important; color: #fff !important;
  border: 0 !important; box-shadow: none !important; backdrop-filter: none !important;
  border-radius: 18px !important; padding: 7px 12px !important; width: fit-content !important; text-align: left;
  font-size: 0.9375rem !important; line-height: 22px !important;
}
.bh-main [data-slot='aui_user-message-root'] :is(button.composer-human-message, div.composer-human-message[data-selectable-text]) * { color: #fff !important; }
.bh-main [data-slot='aui_user-message-root'] :is(button.composer-human-message, div.composer-human-message[data-selectable-text]) .sticky-human-clamp * { line-height: 22px !important; }

/* Images you attach sit on your side too. */
.bh-main [data-slot='aui_directive-text'] { margin-left: auto; }
.bh-main [data-slot='aui_directive-text'] [data-slot='aui_embedded-images'] { justify-content: flex-end; }

/* Composer: a pill at one line; from the second line the text takes the
   full width and the buttons move to a row underneath. */
.bh-main [data-slot='composer-dock'] { max-width: min(764px, calc(100% - 48px)) !important; }
.bh-main [data-slot='composer-dock'],
.bh-main [data-slot='composer-dock'] *,
.bh-main [data-slot='composer-dock'] *::before,
.bh-main [data-slot='composer-dock'] *::after { box-shadow: none !important; backdrop-filter: none !important; }
.bh-main form[data-slot='composer-root'] {
  --composer-fill: var(--bh-raised); --composer-control-primary-size: 32px; --composer-input-max-height: 176px;
  border-radius: 29px !important;
}
.bh-main form[data-slot='composer-root'] > div:first-child { display: none !important; }
.bh-main form[data-slot='composer-root'] > div,
.bh-main form[data-slot='composer-root'] [data-slot='composer-surface'],
.bh-main form[data-slot='composer-root'] [data-slot='composer-surface'] > div,
.bh-main form[data-slot='composer-root'] [data-slot='composer-fade'] { border-radius: 29px !important; }
.bh-main form[data-slot='composer-root'] [data-slot='composer-surface'] > div:first-child { background: var(--bh-raised) !important; opacity: 1 !important; }
.bh-main form[data-slot='composer-root'] [data-slot='composer-surface'][data-slot] {
  border: 1px solid var(--bh-line) !important; background: var(--bh-raised) !important;
  transition: border-color 200ms var(--bh-ease), background-color 200ms var(--bh-ease) !important;
}
.bh-main form[data-slot='composer-root']:focus-within [data-slot='composer-surface'][data-slot] { border-color: #4b4b47 !important; }
.bh-main form[data-slot='composer-root'] [data-slot='composer-fade'] { padding: 12px !important; -webkit-mask-image: none !important; mask-image: none !important; }
.bh-main form[data-slot='composer-root'] [data-slot='composer-fade'] > div.grid { column-gap: 8px !important; row-gap: 8px !important; }
.bh-main form[data-slot='composer-root'] [data-slot='composer-fade'] > div.grid > div:first-child { transform: none !important; translate: none !important; align-self: center !important; }
.bh-main form[data-slot='composer-root'].bh-multi [data-slot='composer-fade'] > div.grid {
  grid-template-areas: "input input input" "menu . controls" !important;
}
.bh-main form[data-slot='composer-root'].bh-multi [data-slot='composer-rich-input'] { padding-left: 2px !important; }
.bh-main [data-slot='composer-rich-input'].bh-overflow {
  -webkit-mask-image: linear-gradient(transparent, #000 16px, #000 calc(100% - 10px), transparent);
  mask-image: linear-gradient(transparent, #000 16px, #000 calc(100% - 10px), transparent);
}
.bh-main form[data-slot='composer-root'] button[aria-label^='Model'],
.bh-main form[data-slot='composer-root'] button[aria-label='Switch model'],
.bh-main form[data-slot='composer-root'] button[aria-label^='Open model picker'],
.bh-main form[data-slot='composer-root'] button[aria-label^='Effort'],
.bh-main form[data-slot='composer-root'] button[aria-label='Voice chat engine'] { display: none !important; }
.bh-main form[data-slot='composer-root'] button[aria-label='Add context'] {
  width: 32px !important; height: 32px !important; border-radius: 9999px !important;
  background: var(--bh-fill) !important; color: var(--bh-text) !important;
}
.bh-main form[data-slot='composer-root'] button[aria-label='Add context']:hover { background: #ffffff21 !important; }
.bh-main form[data-slot='composer-root'] [data-slot='fan-menu-anchor'] > i { display: none !important; }
.bh-main form[data-slot='composer-root'] button[aria-label='Voice dictation'] {
  width: 32px !important; height: 32px !important; border-radius: 9999px !important; background: transparent !important; color: var(--bh-muted) !important;
}
.bh-main form[data-slot='composer-root'] button[aria-label='Voice dictation']:hover { background: var(--bh-hover) !important; color: var(--bh-text) !important; }
.bh-main form[data-slot='composer-root'] button[aria-label='Voice dictation'] i { font-size: 16px !important; }
/* While dictating, the mic turns into a stop button like the reply Stop. */
.bh-main form[data-slot='composer-root'] [data-slot='fan-menu-anchor'] button[aria-pressed='true'] {
  width: 32px !important; height: 32px !important; border-radius: 9999px !important;
  background: var(--bh-fill) !important; color: var(--bh-text) !important;
}
.bh-main form[data-slot='composer-root'] [data-slot='fan-menu-anchor'] button[aria-pressed='true']:hover { background: #ffffff21 !important; }
.bh-main [data-slot='fan-menu'] button[aria-pressed='true'] { background: var(--bh-fill) !important; color: var(--bh-text) !important; }
/* "Dictating 0:02" and "Reading aloud" strips above the input, shaped like
   the teammates card. */
.bh-main [data-slot='composer-fade'] > div[role='status'][aria-live='polite'] {
  height: 36px !important; gap: 10px !important; padding: 0 8px !important;
  border: 0 !important; border-radius: 17px !important; background: var(--bh-hover) !important;
  box-shadow: none !important; backdrop-filter: none !important;
  font-size: 13px !important; color: var(--bh-muted) !important;
}
.bh-main [data-slot='composer-fade'] > div[role='status'][aria-live='polite'] > div:first-child {
  width: 22px !important; height: 22px !important;
  background: color-mix(in srgb, var(--bh-bot) 18%, transparent) !important; color: var(--bh-bot) !important;
}
.bh-main [data-slot='composer-fade'] > div[role='status'][aria-live='polite'] > div:nth-child(2) > span:first-child { color: var(--bh-text) !important; font-weight: 500 !important; }
.bh-main [data-slot='composer-fade'] > div[role='status'][aria-live='polite'] > div:nth-child(2) > span.font-mono {
  font-family: inherit !important; font-size: 13px !important; font-variant-numeric: tabular-nums; color: var(--bh-faint) !important;
}
.bh-main [data-slot='composer-fade'] > div[role='status'][aria-live='polite'] > div[aria-hidden='true'] { color: var(--bh-muted) !important; padding-right: 4px; }
.bh-main [data-slot='composer-fade'] > div[role='status'][aria-live='polite'] canvas { color: var(--bh-muted) !important; }
.bh-main [data-slot='composer-fade'] > div[role='status'][aria-live='polite'] > button {
  height: 28px !important; padding: 0 12px !important; border-radius: 9999px !important;
  background: var(--bh-fill) !important; color: var(--bh-text) !important; font-size: 12px !important;
}
.bh-main form[data-slot='composer-root'] button[aria-label='Start voice conversation'],
.bh-main form[data-slot='composer-root'] button[type='submit'] {
  width: 32px !important; height: 32px !important; min-width: 32px; flex: none; border-radius: 9999px !important;
  animation: bh-pop 0.2s var(--bh-expo);
}
.bh-main form[data-slot='composer-root'] button[aria-label='Start voice conversation'] { background: var(--bh-fill) !important; color: var(--bh-bot) !important; }
.bh-main form[data-slot='composer-root'] button[aria-label='Start voice conversation']:hover { background: #ffffff21 !important; }
.bh-main form[data-slot='composer-root'] button[type='submit'] { background: var(--bh-bot) !important; color: #1e1d1d !important; }
.bh-main form[data-slot='composer-root'] button[type='submit'] * { color: inherit !important; }
.bh-main form[data-slot='composer-root'] button[type='submit']:is([aria-label='Stop'], [aria-label^='Stop ']) { background: var(--bh-fill) !important; color: var(--bh-text) !important; }
.bh-main form[data-slot='composer-root'] button[type='submit']:disabled { opacity: 0.4 !important; }
.bh-main form[data-slot='composer-root'] button[aria-label='Start voice conversation']:active,
.bh-main form[data-slot='composer-root'] button[type='submit']:active { transform: scale(0.92); }
.bh-main form[data-slot='composer-root'] button { transition: background-color 120ms var(--bh-ease), color 120ms var(--bh-ease), opacity 120ms var(--bh-ease), transform 120ms var(--bh-ease) !important; }
.bh-main [data-slot='composer-rich-input'] { font-size: 15px !important; line-height: 24px !important; padding-top: 4px !important; padding-bottom: 4px !important; }
/* The tray above the composer (queued messages, to-dos, background tasks) is
   its own card with a gap, in the same materials as the composer. */
.bh-main [data-slot='composer-status-stack'] { padding-bottom: 8px; }
.bh-main [data-slot='composer-status-stack'] > div {
  margin: 0 5px !important; padding: 6px !important; border: 1px solid var(--bh-line) !important;
  border-radius: 20px !important; background: var(--bh-raised) !important;
}
.bh-main [data-slot='composer-status-stack'] [data-slot='status-stack-section'] + [data-slot='status-stack-section'] { border-top: 1px solid var(--bh-rim); margin-top: 4px; padding-top: 4px; }
.bh-main [data-slot='composer-status-stack'] .status-section-header { padding: 0 !important; }
.bh-main [data-slot='composer-status-stack'] .status-section-trigger {
  min-height: 32px; padding: 0 10px !important; gap: 8px !important; border-radius: 12px;
  font-size: 0.8125rem !important; color: var(--bh-muted) !important;
  transition: background-color 120ms var(--bh-ease), color 120ms var(--bh-ease) !important;
}
.bh-main [data-slot='composer-status-stack'] .status-section-trigger:hover { background: var(--bh-hover); color: var(--bh-text) !important; }
.bh-main [data-slot='composer-status-stack'] .status-section-icon { display: none !important; }
.bh-main [data-slot='composer-status-stack'] .status-section-trigger > .codicon { font-size: 12px !important; }
.bh-main [data-slot='composer-status-stack'] .status-row {
  grid-template-columns: 16px minmax(0, 1fr) auto 24px !important; column-gap: 8px !important; align-items: center !important;
  min-height: 36px; padding: 0 6px 0 10px !important; border-radius: 12px !important; background: transparent;
  transition: background-color 120ms var(--bh-ease);
}
.bh-main [data-slot='composer-status-stack'] .status-row:hover { background: var(--bh-hover) !important; }
.bh-main [data-slot='composer-status-stack'] .status-row-icon { grid-column: 1 !important; height: auto !important; color: var(--bh-muted); }
.bh-main [data-slot='composer-status-stack'] .status-row-content { grid-column: 2 !important; align-items: center !important; }
.bh-main [data-slot='composer-status-stack'] .status-row-actions { grid-column: 3 !important; align-self: center !important; }
.bh-main [data-slot='composer-status-stack'] .status-row-actions > button { margin-top: 0 !important; }
.bh-main [data-slot='composer-status-stack'] .status-row-dismiss { grid-column: 4 !important; height: auto !important; }
.bh-main [data-slot='composer-status-stack'] .status-row-content > span:first-child { font-size: 0.8125rem !important; line-height: 20px !important; }
.bh-main [data-slot='composer-status-stack'] .status-dismiss-button {
  width: 24px !important; height: 24px !important; border-radius: 9999px !important; color: var(--bh-muted) !important;
  transition: background-color 120ms var(--bh-ease), color 120ms var(--bh-ease);
}
.bh-main [data-slot='composer-status-stack'] .status-dismiss-button:hover { background: var(--bh-fill) !important; color: var(--bh-text) !important; }
/* Editing a sent message: the bubble becomes a small composer in place. */
.bh-main form[data-slot='aui_edit-composer-root'] .composer-human-message-container { background: transparent !important; border-radius: 20px !important; }
.bh-main form[data-slot='aui_edit-composer-root'] .composer-human-message {
  background: var(--bh-raised) !important; border: 1px solid #4b4b47 !important; border-radius: 20px !important;
  padding: 8px 8px 8px 14px !important; box-shadow: none !important; backdrop-filter: none !important;
}
.bh-main form[data-slot='aui_edit-composer-root'] [data-slot='composer-rich-input'] {
  font-size: 15px !important; line-height: 22px !important; padding: 5px 44px 5px 0 !important; color: var(--bh-text) !important; caret-color: var(--bh-text);
}
.bh-main form[data-slot='aui_edit-composer-root'] [data-slot='composer-rich-input'] :is(a, .ref) { color: var(--bh-text) !important; }
.bh-main form[data-slot='aui_edit-composer-root'] button[aria-label='Send edited message'] {
  right: 8px !important; bottom: 8px !important; width: 32px !important; height: 32px !important; border-radius: 9999px !important;
  background: var(--bh-bot) !important; color: #1e1d1d !important; transition: transform 120ms var(--bh-ease), opacity 120ms var(--bh-ease);
}
.bh-main form[data-slot='aui_edit-composer-root'] button[aria-label='Send edited message'] i { font-size: 16px !important; color: inherit !important; }
.bh-main form[data-slot='aui_edit-composer-root'] button[aria-label='Send edited message']:active { transform: scale(0.92); }

/* "Response stopped" under a reply that was cut off: a quiet caption. */
.bh-main [data-slot='aui_assistant-message-stopped'],
.bh-main [data-slot='aui_assistant-message-continuing'] { gap: 6px !important; padding-top: 4px !important; font-size: 0.8125rem !important; line-height: 18px; color: var(--bh-faint) !important; }
.bh-main [data-slot='aui_assistant-message-stopped'] > .codicon { display: none !important; }

/* "Waiting on teammates": messages this bot sent to other bots that have not
   landed yet. It sits inside the composer, above the input. */
.bh-main [data-slot='teammate-waits'] {
  border: 0 !important; border-radius: 17px !important; background: var(--bh-hover) !important;
  padding: 6px 6px 6px 12px !important; margin-bottom: 4px; font-size: 0.8125rem !important; line-height: 20px;
}
.bh-main [data-slot='teammate-waits'] > div:first-child { min-height: 28px; gap: 0 !important; font-weight: 500 !important; color: var(--bh-muted) !important; }
.bh-main [data-slot='teammate-waits'] > div:first-child > .codicon { display: none !important; }
.bh-main [data-slot='teammate-waits'] li { min-height: 32px; gap: 8px !important; padding: 0 !important; }
.bh-main [data-slot='teammate-waits'] li > span:nth-of-type(1) { color: var(--bh-text) !important; font-weight: 500 !important; }
.bh-main [data-slot='teammate-waits'] li .text-destructive { color: color-mix(in srgb, #ff263c 70%, var(--bh-text)) !important; }
.bh-main [data-slot='teammate-waits'] li > .tabular-nums { color: var(--bh-faint) !important; }
.bh-main [data-slot='teammate-waits'] li button {
  height: 28px !important; min-width: 28px; border-radius: 9999px !important; color: var(--bh-muted) !important;
  transition: background-color 120ms var(--bh-ease), color 120ms var(--bh-ease) !important;
}
.bh-main [data-slot='teammate-waits'] li button:not([aria-label]) { padding: 0 12px !important; background: var(--bh-fill) !important; color: var(--bh-text) !important; font-size: 0.8125rem !important; }
.bh-main [data-slot='teammate-waits'] li button:hover:not(:disabled) { background: #ffffff21 !important; color: var(--bh-text) !important; }
.bh-main [data-slot='teammate-waits'] p { color: var(--bh-faint) !important; }

/* The grip only matters for bringing a hidden tray back. */
.bh-main [data-slot='composer-dock']:has(.status-drawer:not([data-collapsed])) [data-slot='status-drawer-toggle'] { display: none !important; }

.bh-main [data-slot='composer-rich-input']:is(:empty, [data-empty])::before { content: var(--bh-placeholder, attr(data-placeholder)) !important; color: var(--bh-faint) !important; }

/* ---------- phone ----------
   On a narrow screen it works like a messaging app: the bot list is the home
   screen, a chat slides in over it, and the bot panel slides in over the chat.
   Back (the button or the system gesture) slides each one away again. */
html.bh-m { --bh-push: cubic-bezier(0.32, 0.72, 0, 1); }
html.bh-m, html.bh-m body { overscroll-behavior: none; }
html.bh-m * { -webkit-tap-highlight-color: transparent; }
html.bh-m :is([aria-label='Hide sidebar'], [aria-label='Show sidebar']),
html.bh-m [data-narrow-overlay-backdrop],
html.bh-m [data-narrow-overlay] > .bh-m-tabs { display: none !important; }
html.bh-m .bh-stage { overflow: hidden; }
html.bh-m [data-narrow-overlay='${BOTS_PANE}'] {
  width: 100% !important; padding-top: 0 !important; border: 0 !important; box-shadow: none !important;
  background: var(--bh-bg) !important; transition: transform 380ms var(--bh-push);
}
html.bh-m [data-narrow-overlay='${BOTS_PANE}']::after {
  content: ''; position: absolute; inset: 0; z-index: 10; background: #000; opacity: 0; pointer-events: none;
  transition: opacity 380ms var(--bh-push);
}
html.bh-m:not(.bh-m-list) [data-narrow-overlay='${BOTS_PANE}'] { transform: translateX(-28%); }
html.bh-m:not(.bh-m-list) [data-narrow-overlay='${BOTS_PANE}']::after { opacity: 0.45; }
html.bh-m .bh-main {
  z-index: 41; background: var(--bh-bg) !important; box-shadow: -1px 0 0 var(--bh-line);
  transition: transform 380ms var(--bh-push), visibility 0s;
}
html.bh-m.bh-m-list .bh-main { transform: translateX(100%); visibility: hidden; transition: transform 380ms var(--bh-push), visibility 0s 380ms; }

/* The list: roomier rows, and press states instead of hover. */
html.bh-m .bh-pane { padding-top: 56px; }
html.bh-m .bh-pane > div:first-child, html.bh-m #${SEARCH_ID} { top: 10px; }
html.bh-m .bh-pane > div:first-child button[aria-label='New bot or group chat'], html.bh-m #${SEARCH_ID} { width: 36px !important; height: 36px !important; }
html.bh-m [data-slot='bots-roster'] > div { padding: 0 8px 12px !important; }
html.bh-m [data-slot='bots-roster'] [data-roster-key] { gap: 14px !important; padding: 10px 12px !important; }
html.bh-m [data-slot='bots-roster'] [data-roster-key] > div:first-child :is(svg, img) { width: 48px !important; height: 48px !important; }
html.bh-m [data-slot='bots-roster'] [data-roster-key] .truncate.font-medium { font-size: 1rem !important; color: var(--bh-text); }
html.bh-m [data-slot='bots-roster'] [data-roster-key] .text-xs { font-size: 0.875rem !important; line-height: 20px; }
html.bh-m [data-slot='bots-roster'] [data-roster-key='${featured}'] .truncate.font-medium { font-size: 0.875rem !important; }
html.bh-m [data-slot='bots-roster'] [data-roster-key='${featured}'] > div:first-child :is(svg, img) { width: 72px !important; height: 72px !important; }
html.bh-m [data-slot='bots-roster'] [data-roster-key][data-roster-key]:is(:hover, .bh-active) { background: transparent !important; }
html.bh-m [data-slot='bots-roster'] [data-roster-key][data-roster-key]:active { background: var(--bh-fill) !important; }
html.bh-m #${FOOTER_ID} { padding: 12px 20px calc(14px + env(safe-area-inset-bottom)); }

/* The chat: back on the left, the bot's name in the middle. */
#bot-ui-back { display: none; }
html.bh-m #bot-ui-back {
  display: grid; place-items: center; position: absolute; top: 8px; left: 6px; z-index: 45;
  width: 40px; height: 40px; border: 0; border-radius: 9999px; background: transparent; color: var(--bh-text); cursor: pointer;
  transition: background-color 120ms var(--bh-ease);
}
html.bh-m #bot-ui-back:active { background: var(--bh-fill); }
html.bh-m #bot-ui-back i { font-size: 22px !important; }
html.bh-m #${PILL_ID} { max-width: calc(100% - 112px); }
html.bh-m #${PILL_ID} > span { overflow: hidden; text-overflow: ellipsis; }
html.bh-m #${PILL_ID}:hover { box-shadow: inset 0 0 0 0.5px #ffffff2e, inset 0 0 0 0.5px #00000038, inset 0 0.5px 0 #ffffff38, 0 2px 8px #0000002e; }
html.bh-m .bh-main [data-slot='aui_thread-content'] { padding-top: 60px; padding-inline: 16px !important; }
/* Your bubbles sit as close to the right edge as the bot's do to the left. */
html.bh-m .bh-main [data-slot='aui_user-message-root'] { padding-inline: 0 !important; margin-inline: 0 !important; width: 100% !important; }
html.bh-m .bh-main [data-slot='aui_thread-viewport'].bh-scrolled {
  -webkit-mask-image: linear-gradient(to bottom, transparent 0, transparent 44px, #000 76px);
  mask-image: linear-gradient(to bottom, transparent 0, transparent 44px, #000 76px);
}
/* Editing stays on your latest message only. */
html.bh-m .bh-main [data-slot='aui_message-group']:has(~ [data-slot='aui_message-group']) [data-slot='aui_user-touch-edit'] { display: none !important; }
html.bh-m .bh-main [data-slot='aui_assistant-message-content'] { max-width: 86%; }
html.bh-m .bh-main [data-slot='aui_user-message-root'] [data-slot='popover-anchor'] { max-width: 86% !important; }
html.bh-m .bh-main [data-slot='composer-dock'] { max-width: calc(100% - 24px) !important; }
html.bh-m .bh-main [data-slot='composer-rich-input'] { font-size: 16px !important; }
/* One line while short, as on a wider screen (Hermes stacks it on phones). */
html.bh-m .bh-main form[data-slot='composer-root'] [data-slot='composer-fade'] > div.grid { grid-template-columns: auto minmax(0, 1fr) auto !important; }
html.bh-m .bh-main form[data-slot='composer-root']:not(.bh-multi) [data-slot='composer-fade'] > div.grid { grid-template-areas: "menu input controls" !important; }

/* The bot's screen: a page over the chat, the width of the phone. */
html.bh-m .bh-main, html.bh-m .bh-m-fit { min-width: 0 !important; }
html.bh-m .bh-m-subpane { padding-top: 56px; }
html.bh-m .bh-m-subpane div:has(> [data-remote-screen]) { margin: 0 12px 12px; }
html.bh-m .bh-m-subpane div:has(> div > [data-remote-screen]) > div.border-b { min-height: 48px; padding: 0 12px 0 16px !important; }
html.bh-m .bh-m-subpane div:has(> div > [data-remote-screen]) > div.border-b > span.text-muted-foreground { display: none !important; }
html.bh-m .bh-m-subpane :is(p, div.text-sm) { text-wrap: balance; }

/* The bot panel: a page of its own, back on the left. */
html.bh-m .bh-info {
  position: fixed !important; inset: 0; z-index: 60; flex: none !important; width: auto !important; min-width: 0 !important; max-width: none !important;
  border: 0 !important; transition: transform 320ms var(--bh-push); animation: bh-m-push 380ms var(--bh-push);
}
html.bh-m .bh-info.bh-m-leaving { transform: translateX(100%); }
@keyframes bh-m-push { from { transform: translateX(100%); } }
html.bh-m .bh-info [data-panel-header] { height: 52px !important; }
html.bh-m .bh-info button[aria-label='Minimize'] {
  position: fixed; top: 8px; left: 6px; right: auto; z-index: 5; width: 40px !important; height: 40px !important;
  border-radius: 9999px !important; background: transparent !important; color: var(--bh-text) !important; opacity: 1 !important; visibility: visible !important;
}
html.bh-m .bh-info button[aria-label='Minimize']:active { background: var(--bh-fill) !important; }
html.bh-m .bh-info button[aria-label='Minimize'] i { font-size: 22px !important; opacity: 1 !important; visibility: visible !important; }
html.bh-m .bh-info button[aria-label='Minimize'] i::before { content: '\\eab5' !important; }

/* Honour the system's reduce-motion setting. */
@media (prefers-reduced-motion: reduce) {
  .bh-main *, .bh-typing-row *, #${PILL_ID} *, .bh-panel, [data-slot='bots-roster'] *, [data-slot='bots-roster'] *::after { animation: none !important; }
  .bh-status-text { -webkit-mask-image: none; mask-image: none; }
  html.bh-m :is(.bh-main, [data-narrow-overlay], [data-narrow-overlay]::after, .bh-info) { transition: none !important; animation: none !important; }
}
`

function initials(name) {
  return (name || '?').trim().split(/\s+/).map(w => w[0]).slice(0, 2).join('').toUpperCase()
}

function button(label, icon, onClick) {
  const b = document.createElement('button')
  b.type = 'button'
  b.title = label
  b.setAttribute('aria-label', label)
  b.innerHTML = `<i class="codicon codicon-${icon}"></i>`
  b.onclick = onClick
  return b
}

function buildFooter(name) {
  const foot = document.createElement('div')
  foot.id = FOOTER_ID
  const av = document.createElement('div')
  av.className = 'bh-avatar'
  av.textContent = initials(name)
  const nm = document.createElement('div')
  nm.className = 'bh-name'
  nm.textContent = name
  foot.append(av, nm, button('Settings', 'settings-gear', () => document.querySelector("[aria-label='Open settings']")?.click()))
  return foot
}

const text = el => (el?.textContent || '').trim()

const VISIBLE = "p, li, pre, table, img, video, audio, h1, h2, h3, h4, blockquote, [data-slot='aui_embedded-images'], [data-slot='clarify-inline']"
const HIDDEN = "[data-slot='tool-block'], [data-slot='aui_thinking-disclosure'], .bh-unanswered"
const TURN = "[data-slot='aui_assistant-message-content']"
/** Bot turns that were only tool calls leave an empty bubble: hide it. */
const markEmpty = c => {
  const shown = [...c.querySelectorAll(VISIBLE)].some(el => !el.closest(HIDDEN))
  if (shown === c.classList.contains('bh-empty')) c.classList.toggle('bh-empty', !shown)
}

/** The step a working bot is on, from its newest tool row ("Running df -h"). */
function currentStep(content) {
  const tools = content.querySelectorAll("[data-slot='tool-block'] [data-slot='tool-block']")
  const last = tools[tools.length - 1]
  let step = last ? (last.innerText || last.textContent || '').split('\n')[0].trim() : ''
  if (/^(ran|read|wrote|edited|searched|fetched)\b/i.test(step)) step = ''
  if (!step && content.querySelector("[data-slot='aui_thinking-disclosure']")) step = 'Thinking'
  step = step.replace(/\s+\+\s*\d+\s+\w+$/, '')
  return step.length > 48 ? step.slice(0, 47) + '…' : step
}

/** A raw tool row ("Running pdftotext a.pdf") as something a person would say. */
function friendly(step) {
  const s = (step || '').toLowerCase()
  if (!s) return ''
  if (s === 'thinking') return 'Thinking'
  if (/\.pdf\b|\bpdf\b/.test(s)) return 'Working on the PDF'
  if (/\.(png|jpe?g|gif|webp)\b|image|screenshot|vision/.test(s)) return 'Looking at the image'
  if (/^search|web.?search|google|duckduckgo/.test(s)) return 'Searching the web'
  if (/^(fetch|open|brows|visit|navigat|extract)|https?:\/\//.test(s)) return 'Getting more information'
  if (/^(read|list|grep|find|cat)\b/.test(s)) return 'Looking through files'
  if (/^(writ|edit|patch|creat|sav)/.test(s)) return 'Writing it up'
  if (/delegat|subagent|agent/.test(s)) return 'Getting help'
  if (/memory|remember|recall/.test(s)) return 'Checking my notes'
  if (/skill/.test(s)) return 'Looking up how to do this'
  if (/cron|schedul/.test(s)) return 'Setting up a routine'
  if (/mail|email|send/.test(s)) return 'Sending it'
  return 'Working'
}

export default {
  id: 'hermes-bot-ui',
  name: 'Bot UI',
  description: 'Messenger-style Bot Mode: bots-only sidebar, chat bubbles in each bot\'s colour, no tool clutter.',
  register(ctx) {
    const prefs = atom({ ...DEFAULTS, ...ctx.storage.get('prefs', {}) })
    const root = document.documentElement

    const style = document.createElement('style')
    style.id = STYLE_ID
    document.getElementById(STYLE_ID)?.remove()
    document.head.appendChild(style)
    let styledFor = null
    const writeStyle = featured => {
      if (styledFor !== featured) {
        style.textContent = css(featured)
        styledFor = featured
      }
    }

    let lastBot = ''
    let infoBox = null
    let lastFooterName = ''

    const ROUTINES_PANE = 'hermes-bots:routines'
    const toggleInfo = () => {
      if (infoBox && infoBox.classList.contains('bh-info')) {
        const btn = infoBox.querySelector("button[aria-label='Minimize']") || infoBox.querySelector("button[aria-label='Close']")
        btn?.click()
      } else {
        host.undismissPane?.(ROUTINES_PANE)
        host.revealPane?.(ROUTINES_PANE)
      }
    }

    // ---------- typing indicator ----------
    // Hermes swaps several timers in and out during a turn, which flickers.
    // One status row stays up from the first moment of work to the last: the
    // bot's face while it works, dots while it thinks, and what it is doing in
    // plain words. Each phrase stays up long enough to be read.
    const HOLD = 1400
    let groupAt = 0, tRow = null, busySince = 0, idleSince = 0, shown = '', shownAt = 0, timer = 0, doneSeq = 0, typingBot = null, switchedAt = 0, spokenLen = 0, spokeAt = 0, sentAt = 0
    const seenTurns = new Set()
    const later = ms => { if (!timer) timer = ctx.setTimeout(() => { timer = 0; schedule() }, ms) }
    const setBusy = on => {
      if (on === root.classList.contains('bh-busy')) return
      root.classList.toggle('bh-busy', on)
      if (!on) {
        // Done: the avatar bounces once.
        root.classList.add('bh-done')
        const seq = ++doneSeq
        ctx.setTimeout(() => { if (seq === doneSeq) root.classList.remove('bh-done') }, 650)
      }
    }
    const typing = main => {
      // Another bot opened: the old chat's status belongs to that bot's row.
      const activeRow = document.querySelector("[data-slot='bots-roster'] .bh-active")
      const bot = activeRow?.getAttribute('data-roster-key') || null
      const now = performance.now()
      if (bot !== typingBot) {
        typingBot = bot; switchedAt = now
        root.classList.remove('bh-busy', 'bh-done')
        busySince = 0; idleSince = 0; shown = ''; spokenLen = 0
        if (tRow) { tRow.remove(); tRow = null }
      }
      const content = main.querySelector("[data-slot='aui_thread-content']")
      const live = main.querySelector("[data-slot='aui_response-loading'], [data-slot='aui_turn-activity']")
      const stop = main.querySelector("form[data-slot='composer-root'] button[aria-label='Stop'], form[data-slot='composer-root'] button[aria-label^='Stop ']")
      // Right after a switch the old chat's markers linger for a frame or two.
      const settling = now - switchedAt < 300 && activeRow?.dataset.bhState !== 'run'
      // A question waiting on you is not the bot working.
      const asking = !!main.querySelector("[data-slot='clarify-inline']:not([data-clarify-settled])")
      if ((live || stop) && !asking && !settling) { idleSince = 0; if (!busySince) busySince = now }
      else if (busySince && !idleSince) idleSince = now
      if (asking) idleSince = idleSince || now - 701
      if (!content || !busySince || (idleSince && now - idleSince > 700)) {
        if (busySince && !asking && tRow) setBusy(false)
        else root.classList.remove('bh-busy')
        busySince = 0; idleSince = 0; shown = ''; spokenLen = 0
        if (tRow) { tRow.remove(); tRow = null }
        return
      }
      if (idleSince) later(750)
      setBusy(true)

      const groups = content.querySelectorAll(":scope > [data-slot='aui_message-group']")
      const last = groups[groups.length - 1]
      const turns = content.querySelectorAll("[data-slot='aui_assistant-message-content']")
      const lastTurn = turns[turns.length - 1]
      // Words arriving are their own sign of life: the row steps aside while
      // the reply streams in, and comes back if it stalls.
      const said = lastTurn && last?.contains(lastTurn) && !lastTurn.classList.contains('bh-empty') ? lastTurn.textContent.length : 0
      if (said !== spokenLen) { spokenLen = said; if (said) spokeAt = now }
      const speaking = said > 0 && !live && now - spokeAt < 1200
      if (speaking) later(1250)
      // Winding down (Hermes rebuilds the turn as it settles): never bring the row back.
      if (speaking || (idleSince && !(tRow && tRow.previousElementSibling === last))) {
        if (tRow) { tRow.remove(); tRow = null }
        return
      }

      // Just sent: wait for your message to land first, so the row doesn't
      // flash under the previous reply and then jump below the new one.
      if (!tRow && now - sentAt < 1500 && groupAt < sentAt) { later(50); return }
      if (!tRow) {
        tRow = document.createElement('div')
        tRow.className = 'bh-typing-row'
        tRow.innerHTML = '<div class="bh-typing"><span class="bh-anim"><span class="bh-face"></span><span class="bh-dots"><i></i><i></i><i></i></span></span><span class="bh-status"><span class="bh-status-text">Working</span></span></div>'
        const face = faceOf(document.querySelector("[data-slot='bots-roster'] .bh-active"))?.cloneNode(true)
        if (face) tRow.querySelector('.bh-face').appendChild(face)
        tRow.addEventListener('animationend', e => { if (e.target === tRow) tRow?.classList.add('bh-settled') })
        shown = 'Working'; shownAt = now
      }
      if (last && tRow.previousElementSibling !== last) last.after(tRow)
      else if (!last && tRow.parentElement !== content) content.appendChild(tRow)

      const want = friendly(turns.length ? currentStep(turns[turns.length - 1]) : '') || 'Thinking'
      if (want === shown) return
      const wait = HOLD - (now - shownAt)
      if (wait > 0) { later(wait + 20); return }
      const bubble = tRow.firstElementChild
      const textEl = tRow.querySelector('.bh-status-text')
      textEl.classList.add('bh-out')
      ctx.setTimeout(() => {
        textEl.textContent = want
        textEl.classList.remove('bh-out')
        bubble.classList.toggle('bh-thinking', want === 'Thinking')
      }, 120)
      shown = want; shownAt = now
    }

    // ---------- long messages ----------
    const CLAMP = 154 // seven 22px lines
    const clampLong = main => {
      for (const clamp of main.querySelectorAll("[data-slot='aui_user-message-root'] .sticky-human-clamp")) {
        const anchor = clamp.closest("[data-slot='popover-anchor']")
        if (!anchor) continue
        const long = clamp.scrollHeight > CLAMP + 8
        if (long !== anchor.classList.contains('bh-long')) anchor.classList.toggle('bh-long', long)
        let more = anchor.querySelector(':scope > .bh-more')
        if (long && !more) {
          more = document.createElement('button')
          more.type = 'button'
          more.className = 'bh-more'
          more.onclick = e => { e.stopPropagation(); anchor.classList.toggle('bh-open'); schedule() }
          anchor.appendChild(more)
        } else if (!long && more) more.remove()
        if (more) {
          const open = anchor.classList.contains('bh-open')
          const label = open ? 'Show less' : 'Show more'
          if (more.dataset.label !== label) {
            more.dataset.label = label
            more.innerHTML = `${label}<i class="codicon codicon-chevron-${open ? 'up' : 'down'}"></i>`
          }
        }
      }
    }

    // ---------- composer ----------
    // From the second line the text takes the full width; it goes back to a
    // single pill once it is empty, so the layout never flips while typing.
    const shapeComposer = main => {
      const form = main.querySelector("form[data-slot='composer-root']")
      const input = form?.querySelector("[data-slot='composer-rich-input']")
      if (!input) return
      const value = input.innerText.replace(/\n$/, '')
      const empty = !value.trim()
      const wasMulti = form.classList.contains('bh-multi')
      const multi = !empty && (wasMulti || value.includes('\n') || input.scrollHeight > 44)
      if (multi !== wasMulti) form.classList.toggle('bh-multi', multi)
      const over = input.scrollHeight > input.clientHeight + 2
      if (over !== input.classList.contains('bh-overflow')) input.classList.toggle('bh-overflow', over)
    }
    const onInput = e => { if (e.target?.closest?.("[data-slot='composer-rich-input']")) schedule() }
    // A message you send eases in once. Hermes rebuilds a turn when it settles;
    // the rebuilt copy must not replay the entrance.
    const onSend = e => {
      const t = e.target
      const viaKey = e.type === 'keydown' && e.key === 'Enter' && !e.shiftKey && t?.closest?.("form[data-slot='composer-root'] [data-slot='composer-rich-input']")
      const viaButton = e.type === 'click' && t?.closest?.("form[data-slot='composer-root'] button[type='submit']")
      if (viaKey || viaButton) sentAt = performance.now()
    }
    // ---------- switching bots ----------
    // Hermes paints a new chat in steps: an empty pane, the last turn or two,
    // then the rest with a scroll to the bottom. Keep it hidden until then.
    let switchAt = 0, oldView = null, oldFirst = null, emptyAt = 0, firstAt = 0, firstCount = 0, lastSig = '', still = 0
    const firstGroup = vp => vp?.querySelector("[data-slot='aui_thread-content'] > [data-slot='aui_message-group']") || null
    const settle = () => {
      if (!switchAt) return
      const now = performance.now()
      const vp = document.querySelector(".bh-main [data-slot='aui_thread-viewport']")
      const loading = document.querySelector(".bh-main div[role='status'].inset-0")
      let done = now - switchAt > 1200
      if (!done && vp && !loading && (vp !== oldView || firstGroup(vp) !== oldFirst)) {
        const count = vp.querySelectorAll("[data-slot='aui_thread-content'] > [data-slot='aui_message-group']").length
        const earlier = !!vp.querySelector("[data-slot='aui_thread-content'] > button")
        const sig = Math.round(vp.scrollTop) + ':' + vp.scrollHeight + ':' + count
        still = sig === lastSig ? still + 1 : 0
        lastSig = sig
        if (!count) {
          // An empty chat stays empty; one with history fills in shortly.
          emptyAt = emptyAt || now
          done = still >= 2 && !earlier && now - emptyAt > 250
        } else {
          if (!firstCount) { firstAt = now; firstCount = count }
          // A "Show earlier" button over the first few turns means older ones are on the way.
          const waiting = earlier && count === firstCount && now - firstAt < 400
          const atEnd = vp.scrollHeight - vp.scrollTop - vp.clientHeight < 4
          done = still >= 2 && !waiting && (atEnd || now - firstAt > 400)
        }
      }
      if (done) { switchAt = 0; root.classList.remove('bh-switch') }
      else requestAnimationFrame(settle)
    }
    const onSwitch = e => {
      const row = e.target?.closest?.("[data-slot='bots-roster'] [data-roster-key]")
      if (!row || row.classList.contains('bh-active') || e.button) return
      const vp = document.querySelector(".bh-main [data-slot='aui_thread-viewport']")
      if (!vp) return
      oldView = vp; oldFirst = firstGroup(vp); emptyAt = 0; firstAt = 0; firstCount = 0; lastSig = ''; still = 0
      root.classList.add('bh-switch')
      if (!switchAt) requestAnimationFrame(settle)
      switchAt = performance.now()
    }
    document.addEventListener('click', onSwitch, true)
    ctx.onDispose(() => { document.removeEventListener('click', onSwitch, true); switchAt = 0 })
    document.addEventListener('keydown', onSend, true)
    document.addEventListener('click', onSend, true)
    ctx.onDispose(() => { document.removeEventListener('keydown', onSend, true); document.removeEventListener('click', onSend, true) })
    const enter = main => {
      const groups = main.querySelectorAll("[data-slot='aui_thread-content'] > [data-slot='aui_message-group']")
      const last = groups[groups.length - 1]
      if (!last || last.dataset.bhSeen) return
      last.dataset.bhSeen = '1'
      const key = typingBot + '|' + text(last.querySelector("[data-slot='aui_user-message-root']")).slice(0, 200)
      if (seenTurns.has(key)) return
      seenTurns.add(key)
      if (performance.now() - sentAt < 2000) last.classList.add('bh-enter')
    }
    document.addEventListener('input', onInput, true)
    ctx.onDispose(() => document.removeEventListener('input', onInput, true))

    // The top of the conversation fades only once it has scrolled.
    const onScroll = e => {
      const v = e.target
      if (!(v instanceof Element) || v.getAttribute('data-slot') !== 'aui_thread-viewport') return
      const scrolled = v.scrollTop > 4
      if (scrolled !== v.classList.contains('bh-scrolled')) v.classList.toggle('bh-scrolled', scrolled)
    }
    document.addEventListener('scroll', onScroll, true)
    ctx.onDispose(() => document.removeEventListener('scroll', onScroll, true))

    // ---------- phone ----------
    // Hermes shows the sidebar on a narrow screen as an overlay that unmounts
    // once closed. Here it stays open as the home screen and the chat slides
    // over it. Each screen pushed gets a history entry, so the system back
    // gesture steps back one screen like it would in an app.
    const narrow = window.matchMedia('(max-width: 639.98px)')
    const phone = () => root.classList.contains('bh-m')
    let listMode = true, openTries = 0, openAt = 0, infoWas = false, letClose = false
    root.classList.add('bh-m-list')
    const setList = on => {
      listMode = on
      if (on !== root.classList.contains('bh-m-list')) root.classList.toggle('bh-m-list', on)
    }
    const screenNow = () => history.state?.bhScreen
    const pushScreen = name => {
      // The entry under the first screen is the list, so going back to it shows the list.
      if (name === 'chat') history.replaceState({ ...(history.state || {}), bhList: 1, bhScreen: undefined }, '', location.href)
      history.pushState({ ...(history.state || {}), bhList: undefined, bhScreen: name }, '', location.href)
    }
    const closeInfo = () => {
      const box = infoBox
      if (!box?.classList.contains('bh-info') || box.classList.contains('bh-m-leaving')) return
      box.classList.add('bh-m-leaving')
      ctx.setTimeout(() => {
        box.classList.remove('bh-m-leaving')
        letClose = true
        try { (box.querySelector("button[aria-label='Minimize']") || box.querySelector("button[aria-label='Close']"))?.click() } finally { letClose = false }
      }, 300)
    }
    // A bot's screen opens as a second tab in the chat's zone. A phone has no
    // tab strip on show, so the screen is a page over the chat and back goes
    // to the conversation, through Hermes's own (hidden) tab picker.
    const subOpen = () => root.classList.contains('bh-m-sub')
    let tabBusy = false, subMarked = false
    const showChat = async () => {
      const picker = document.querySelector(".bh-main [data-slot='compact-tab-picker']")
      if (!picker || tabBusy) return
      tabBusy = true
      root.classList.add('bh-proxy')
      try {
        picker.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, cancelable: true, button: 0, pointerType: 'mouse' }))
        let menu = null
        for (let i = 0; i < 20 && !menu; i++) { await wait(25); menu = document.querySelector("[data-slot='dropdown-menu-content'][data-state='open']") }
        // The conversation is always the zone's first tab.
        menu?.querySelector("[role='menuitemradio']")?.click()
        await wait(30)
        if (document.querySelector("[data-slot='dropdown-menu-content'][data-state='open']")) document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }))
      } finally {
        await wait(200)
        root.classList.remove('bh-proxy'); tabBusy = false
      }
    }
    const goBack = () => {
      if (infoBox?.classList.contains('bh-info')) {
        if (screenNow() === 'info') history.back(); else closeInfo()
      } else if (subOpen()) {
        if (screenNow() === 'sub') history.back(); else showChat()
      } else if (!listMode) {
        if (screenNow() === 'chat') history.back(); else setList(true)
      }
    }
    // Hermes changing route fires popstate too; those entries carry no marker.
    const onPop = () => {
      if (!phone()) return
      const at = screenNow()
      if (at !== 'info' && infoBox?.classList.contains('bh-info')) closeInfo()
      if (at !== 'sub' && subMarked) { subMarked = false; if (subOpen()) showChat() }
      if (history.state?.bhList) setList(true)
    }
    // A bot tapped in the list: its chat slides in once Hermes has routed to it.
    const onOpen = e => {
      if (!phone() || e.button) return
      const row = e.target?.closest?.("[data-slot='bots-roster'] [data-roster-key]")
      if (!row) return
      setList(false)
      if (subOpen()) showChat()
      const before = location.href
      let frames = 0
      const mark = () => {
        if (location.href === before && frames++ < 12) return requestAnimationFrame(mark)
        if (!listMode && !screenNow()) pushScreen('chat')
      }
      requestAnimationFrame(mark)
    }
    // The panel's own close button becomes back, with the page sliding away.
    // Opening the bot's screen from it closes it too, so the screen is in view.
    const onInfoClose = e => {
      if (letClose || !phone()) return
      if (e.target?.closest?.('.bh-info .bh-screen button')) { ctx.setTimeout(goBack, 60); return }
      if (!e.target?.closest?.(".bh-info button[aria-label='Minimize']")) return
      e.preventDefault(); e.stopPropagation()
      goBack()
    }
    document.addEventListener('click', onOpen, true)
    document.addEventListener('click', onInfoClose, true)
    window.addEventListener('popstate', onPop)
    const onNarrow = () => schedule()
    narrow.addEventListener('change', onNarrow)
    ctx.onDispose(() => {
      document.removeEventListener('click', onOpen, true)
      document.removeEventListener('click', onInfoClose, true)
      window.removeEventListener('popstate', onPop)
      narrow.removeEventListener('change', onNarrow)
      document.getElementById('bot-ui-back')?.remove()
      for (const c of ['bh-stage', 'bh-m-tabs', 'bh-m-leaving', 'bh-m-fit', 'bh-m-subpane']) document.querySelectorAll('.' + c).forEach(el => el.classList.remove(c))
      root.classList.remove('bh-m', 'bh-m-list', 'bh-m-sub')
    })
    const phoneSync = main => {
      const overlay = document.querySelector(`[data-narrow-overlay='${BOTS_PANE}']`)
      if (narrow.matches && !overlay && openTries < 5 && performance.now() - openAt > 800) {
        openTries++; openAt = performance.now()
        window.dispatchEvent(new CustomEvent('hermes:pane-toggle-reveal', { detail: { id: BOTS_PANE, mode: 'open' } }))
      }
      if (overlay) {
        openTries = 0
        tag(overlay.parentElement, 'bh-stage')
        tag([...overlay.children].find(c => c.querySelector('[data-narrow-overlay-tab]')), 'bh-m-tabs')
      }
      const on = narrow.matches && !!overlay && !!main
      if (on !== phone()) root.classList.toggle('bh-m', on)
      if (!on) return
      if (main && document.getElementById('bot-ui-back')?.parentElement !== main) {
        document.getElementById('bot-ui-back')?.remove()
        const back = button('Back', 'chevron-left', goBack)
        back.id = 'bot-ui-back'
        main.appendChild(back)
      }
      // Hermes gives a zone holding a screen a minimum width wider than a phone.
      tag(main.parentElement, 'bh-m-fit')
      const chatPane = main.querySelector('[data-chat-surface]')?.parentElement
      const sub = !!chatPane?.hasAttribute('data-pane-hidden')
      const subPane = sub ? [...chatPane.parentElement.children].find(c => c !== chatPane && !c.hasAttribute('data-pane-hidden')) : null
      for (const el of document.querySelectorAll('.bh-m-subpane')) if (el !== subPane) el.classList.remove('bh-m-subpane')
      tag(subPane, 'bh-m-subpane')
      if (!!subPane !== subOpen()) root.classList.toggle('bh-m-sub', !!subPane)
      const infoOpen = !!infoBox?.classList.contains('bh-info')
      if (infoOpen && !infoWas && screenNow() !== 'info') pushScreen('info')
      if (subPane && !infoOpen && !tabBusy && screenNow() === 'chat') { pushScreen('sub'); subMarked = true }
      if (!subPane) subMarked = false
      infoWas = infoOpen
    }

    const tag = (el, cls) => { if (el && !el.classList.contains(cls)) el.classList.add(cls) }
    const label = (panel, cls, title, onAdd) => {
      if (panel.querySelector(':scope > .' + cls)) return
      const el = document.createElement('div')
      el.className = 'bh-label ' + cls
      const t = document.createElement('span')
      t.textContent = title
      el.append(t)
      if (onAdd) {
        const b = document.createElement('button')
        b.type = 'button'
        b.title = 'New scheduled job'
        b.setAttribute('aria-label', 'New scheduled job')
        b.textContent = '+'
        b.onclick = onAdd
        el.append(b)
      }
      panel.appendChild(el)
    }
    /** Lay the bot's info panel out as: avatar and name, its computer, its routines. */
    const tagInfo = box => {
      const screen = box.querySelector("button[aria-label^='Screen']")?.parentElement
      const panel = screen?.parentElement
      if (!panel) return
      const add = box.querySelector("[data-slot='tooltip-trigger'][aria-label='New cron']")
      const head = add?.parentElement
      tag(panel, 'bh-panel'); tag(screen, 'bh-screen'); tag(head, 'bh-head')
      const jobs = [...panel.children].reverse().find(c => c !== head && c !== screen && !c.matches('.bh-label, .bh-effort, .border-t'))
      if (jobs) {
        tag(jobs, 'bh-jobs')
        const empty = /No scheduled jobs/.test(jobs.textContent || '')
        if (empty !== jobs.classList.contains('bh-jobs-empty')) jobs.classList.toggle('bh-jobs-empty', empty)
      }
      label(panel, 'bh-label-computer', 'Computer')
      label(panel, 'bh-label-routines', 'Routines', () => add?.click())
      effortRow(panel)
    }

    /* Reasoning level. Hermes keeps it in the composer's effort pill (hidden
       here); the panel's control drives that pill's own menu, out of sight, so
       the choice goes through Hermes exactly as if picked there. */
    const LEVELS = ['none', 'minimal', 'low', 'medium', 'high', 'xhigh', 'max', 'ultra']
    const PILL_LEVEL = { Off: 'none', Min: 'minimal', Low: 'low', Med: 'medium', High: 'high', XHigh: 'xhigh', Max: 'max', Ultra: 'ultra' }
    const LEVEL_NAME = { none: 'Off', minimal: 'Min', low: 'Low', medium: 'Medium', high: 'High', xhigh: 'XHigh', max: 'Max', ultra: 'Ultra' }
    const effortPill = () => {
      const all = [...document.querySelectorAll(".bh-main [data-testid='reasoning-pill']")]
      return all.find(p => !p.closest('[data-pane-hidden]')) || all[0] || null
    }
    let effortShown = '', effortPicked = '', effortPickedAt = 0, effortBusy = false
    const wait = ms => new Promise(r => ctx.setTimeout(r, ms))
    const pickEffort = async level => {
      const pill = effortPill()
      if (!pill || effortBusy || pill.disabled) return
      effortBusy = true; effortPicked = level; effortPickedAt = performance.now(); schedule()
      root.classList.add('bh-proxy')
      try {
        pill.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, cancelable: true, button: 0, pointerType: 'mouse' }))
        let menu = null
        for (let i = 0; i < 20 && !menu; i++) { await wait(25); menu = document.querySelector("[data-slot='dropdown-menu-content'][data-state='open']") }
        if (menu) {
          if (level === 'none') menu.querySelector("[role='switch']:not([aria-label])[aria-checked='true']")?.click()
          else menu.querySelectorAll("[role='menuitemradio']")[LEVELS.indexOf(level) - 1]?.click()
          await wait(30)
          document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }))
        }
      } finally {
        await wait(200)
        root.classList.remove('bh-proxy'); effortBusy = false
        later(400)
      }
    }
    const effortRow = panel => {
      const pill = effortPill()
      const head = panel.querySelector(':scope > .bh-label-reasoning')
      let row = panel.querySelector(':scope > .bh-effort')
      if (!pill) { head?.remove(); row?.remove(); effortShown = ''; return }
      label(panel, 'bh-label-reasoning', 'Reasoning')
      const said = PILL_LEVEL[text(pill).split('→')[0]] || ''
      // Show the pick at once; Hermes's pill catches up a moment later.
      const fresh = effortPicked && performance.now() - effortPickedAt < 2500
      const level = fresh ? effortPicked : said || effortShown
      if (!fresh) effortPicked = ''
      if (fresh && said === effortPicked) effortPicked = ''
      if (fresh) later(400)
      const levels = ['low', 'medium', 'high', 'max']
      if (level && !levels.includes(level)) levels.push(level)
      levels.sort((a, b) => LEVELS.indexOf(a) - LEVELS.indexOf(b))
      const sig = levels.join(',') + '|' + level
      if (row && row.dataset.sig === sig) return
      if (!row) {
        row = document.createElement('div')
        row.className = 'bh-effort'
        row.setAttribute('role', 'radiogroup')
        row.setAttribute('aria-label', 'Reasoning')
        panel.appendChild(row)
      }
      row.dataset.sig = sig
      effortShown = level
      row.replaceChildren(...levels.map(l => {
        const b = document.createElement('button')
        b.type = 'button'
        b.setAttribute('role', 'radio')
        b.setAttribute('aria-checked', String(l === level))
        b.textContent = LEVEL_NAME[l]
        b.onclick = () => { if (l !== level) pickEffort(l) }
        return b
      }))
    }

    /** With bots from more than one source, Hermes splits the roster into
     *  collapsible sections. Flatten them (CSS) and keep each bot's source as
     *  a small tag when two bots share a name. */
    const tagSources = roster => {
      const list = roster?.firstElementChild
      if (!list) return
      const names = new Map()
      for (const sec of list.children) {
        const head = sec.firstElementChild
        // Source and group-chat sections only; the "Hidden" drawer (border-t) keeps its toggle.
        if (!head || !head.matches('button[aria-expanded]') || sec.classList.contains('border-t')) continue
        tag(sec, 'bh-section'); tag(head, 'bh-section-head')
        // Its header is hidden, so a collapsed section would hide its bots for good.
        if (head.getAttribute('aria-expanded') === 'false' && !sec.dataset.bhOpened) { sec.dataset.bhOpened = '1'; head.click() }
        const source = shortSource(text(head.querySelector('.truncate')))
        for (const row of sec.querySelectorAll('[data-roster-key]')) {
          const n = row.querySelector('.truncate.font-medium')
          if (!n) continue
          const nm = text(n).replace(/ · .*$/, '')
          names.set(nm, (names.get(nm) || 0) + 1)
          n.dataset.bhSrc = source
        }
      }
      for (const n of list.querySelectorAll('.bh-section .truncate.font-medium')) {
        const dup = (names.get(text(n)) || 0) > 1
        const want = dup ? n.dataset.bhSrc : null
        if (want) { if (n.getAttribute('data-bh-source') !== want) n.setAttribute('data-bh-source', want) }
        else if (n.hasAttribute('data-bh-source')) n.removeAttribute('data-bh-source')
      }
    }

    // A bot's face is a drawn shape (svg) or a picture (a pet, an upload).
    const faceOf = row => row?.firstElementChild?.querySelector('img, svg') || null
    // Its colour: the shape's body fill, or for a picture the average of its
    // coloured pixels, worked out once per picture.
    const pictureColours = new Map()
    const pictureColour = img => {
      const src = img.currentSrc || img.src
      if (pictureColours.has(src)) return pictureColours.get(src)
      if (!img.complete || !img.naturalWidth) { img.addEventListener('load', schedule, { once: true }); return null }
      let out = null
      try {
        const c = document.createElement('canvas')
        c.width = c.height = 32
        const g = c.getContext('2d', { willReadFrequently: true })
        g.drawImage(img, 0, 0, 32, 32)
        const d = g.getImageData(0, 0, 32, 32).data
        let r = 0, gr = 0, b = 0, n = 0
        for (let i = 0; i < d.length; i += 4) {
          if (d[i + 3] < 128) continue
          const hi = Math.max(d[i], d[i + 1], d[i + 2]), lo = Math.min(d[i], d[i + 1], d[i + 2])
          if (hi < 40 || lo > 215) continue
          const w = hi - lo + 8
          r += d[i] * w; gr += d[i + 1] * w; b += d[i + 2] * w; n += w
        }
        if (n) out = '#' + [r, gr, b].map(v => Math.round(v / n).toString(16).padStart(2, '0')).join('')
      } catch {}
      pictureColours.set(src, out)
      return out
    }
    const colourOf = row => {
      const face = faceOf(row)
      if (!face) return null
      return face.tagName === 'IMG' ? pictureColour(face) : row.querySelector('path[data-hb-body]')?.getAttribute('fill') || null
    }

    // Hermes keeps a status dot on every session (working, stalled, waiting for
    // an answer, finished unread). Its colour classes say which; the labels are
    // translated, so they are not used.
    // Hermes also calls a bot unread when something ran in the background
    // without adding to its chat, such as a routine. A finished reply only
    // counts as new when the row's preview differs from the one you last saw
    // (or the one it had when the app opened).
    const seenPreview = new Map()
    const rowState = row => {
      const dot = row.querySelector("[role='status']")?.className || ''
      const preview = text(row.querySelector('.text-xs .truncate'))
      const key = row.getAttribute('data-roster-key')
      const running = /--ui-accent/.test(dot), unread = /--ui-success/.test(dot), asking = /amber/.test(dot)
      if (preview && (row.classList.contains('bh-active') || (!seenPreview.has(key) && !running && !unread && !asking))) seenPreview.set(key, preview)
      const quiet = unread && seenPreview.has(key) && seenPreview.get(key) === preview
      const st = running ? 'run' : asking || (unread && !quiet) ? 'new' : ''
      const was = row.dataset.bhState || ''
      if (st !== was) {
        if (st) row.dataset.bhState = st
        else delete row.dataset.bhState
        if (was === 'run' && st !== 'run') {
          row.classList.add('bh-ran')
          ctx.setTimeout(() => row.classList.remove('bh-ran'), 650)
        }
      }
      const av = row.firstElementChild
      if (av && !av.querySelector(':scope > .bh-rowdots')) {
        const dots = document.createElement('span')
        dots.className = 'bh-rowdots'
        dots.setAttribute('aria-hidden', 'true')
        dots.append(document.createElement('i'), document.createElement('i'), document.createElement('i'))
        av.appendChild(dots)
      }
      const fill = colourOf(row)
      if (fill && row.style.getPropertyValue('--bh-row') !== fill) row.style.setProperty('--bh-row', fill)
    }

    const sync = () => {
      const { name, featuredBot } = prefs.get()

      // Zones: tag them once so the CSS needs no :has() scans.
      const roster = document.querySelector("[data-slot='bots-roster']")
      tagSources(roster)
      const keys = roster ? [...roster.querySelectorAll('[data-roster-key]')].map(r => r.getAttribute('data-roster-key')) : []
      writeStyle(pickFeatured(keys, featuredBot))
      const side = roster?.closest('[data-tree-group]')
      if (side && !side.classList.contains('bh-side')) side.classList.add('bh-side')
      const thread = document.querySelector("[data-slot='thread']")
      const main = thread?.closest('[data-tree-group]')
      if (main && !main.classList.contains('bh-main')) main.classList.add('bh-main')
      const rail = document.querySelector("[data-slot='pane-tab'][aria-label='Scheduled jobs']")
      const railBox = rail?.closest('[data-tree-group]')?.parentElement
      if (railBox && railBox !== main?.parentElement) {
        // Collapsed it is a thin vertical "Scheduled jobs" strip: hide that.
        // Opened from the name pill it is the bot's info panel.
        const collapsed = /1\.75rem/.test(railBox.getAttribute('style') || '')
        if (collapsed !== railBox.classList.contains('bh-hidden')) railBox.classList.toggle('bh-hidden', collapsed)
        if (collapsed === railBox.classList.contains('bh-info')) railBox.classList.toggle('bh-info', !collapsed)
        infoBox = railBox
        if (!collapsed) tagInfo(railBox)
      } else infoBox = null

      if (side && main) {
        const flipped = side.getBoundingClientRect().left > main.getBoundingClientRect().left
        if (flipped !== root.classList.contains('bh-flipped')) root.classList.toggle('bh-flipped', flipped)
      }

      // The bot panel is the one thing on the right: Files, terminal and any
      // other pane group step aside while it is open and come back when it
      // closes, and the chat takes the room they leave.
      const infoOpen = !!infoBox?.classList.contains('bh-info')
      const keep = [side, main, infoBox].filter(Boolean)
      const off = new Set(), grow = new Set()
      if (infoOpen && main) {
        for (const z of document.querySelectorAll('[data-tree-group]')) {
          if (keep.some(k => k === z || k.contains(z) || z.contains(k))) continue
          // The whole branch this group sits in, up to the box shared with the chat, panel or sidebar.
          let box = z
          while (box.parentElement && !keep.some(k => box.parentElement.contains(k))) box = box.parentElement
          if (!box.querySelector("[data-slot='composer-root']")) off.add(box)
        }
        for (let el = main.parentElement; el && !(side && el.contains(side)); el = el.parentElement) {
          if (/flex:/.test(el.getAttribute('style') || '')) grow.add(el)
        }
      }
      for (const el of document.querySelectorAll('.bh-aside-off')) if (!off.has(el)) el.classList.remove('bh-aside-off')
      for (const el of off) tag(el, 'bh-aside-off')
      for (const el of document.querySelectorAll('.bh-grow')) if (!grow.has(el)) el.classList.remove('bh-grow')
      for (const el of grow) tag(el, 'bh-grow')

      // Tab strips come back while a zone holds more than its own pane.
      const tabsIn = zone => [...(zone?.querySelector(':scope > [data-panel-header]')?.querySelectorAll("[data-slot='pane-tab']") || [])]
      const sideTabs = tabsIn(side).some(t => !['sessions', BOTS_PANE].includes(t.getAttribute('data-pane-tab-id')))
      if (side && sideTabs !== side.classList.contains('bh-tabs')) side.classList.toggle('bh-tabs', sideTabs)
      const mainTabs = tabsIn(main).length > 1
      if (main && mainTabs !== main.classList.contains('bh-tabs')) main.classList.toggle('bh-tabs', mainTabs)

      // Window drag strips (Desktop), first in each pane so its buttons win.
      for (const zone of [side, main, infoBox?.querySelector('[data-tree-group]')]) {
        if (!zone) continue
        const strip = zone.firstElementChild
        if (strip?.classList.contains('bh-drag')) continue
        zone.querySelector(':scope > .bh-drag')?.remove()
        const el = document.createElement('div')
        el.className = 'bh-drag'
        el.setAttribute('aria-hidden', 'true')
        zone.prepend(el)
      }

      const pane = roster?.parentElement
      if (pane) {
        if (!pane.classList.contains('bh-pane')) pane.classList.add('bh-pane')
        const searchRow = [...pane.children].find(c => c !== roster && c.querySelector?.('input'))
        if (searchRow && !searchRow.classList.contains('bh-search-row')) searchRow.classList.add('bh-search-row')
        let search = document.getElementById(SEARCH_ID)
        if (searchRow && !search) {
          search = button('Search bots', 'search', () => {
            pane.classList.toggle('bh-search-open')
            if (pane.classList.contains('bh-search-open')) ctx.setTimeout(() => searchRow.querySelector('input')?.focus(), 30)
          })
          search.id = SEARCH_ID
          pane.appendChild(search)
        } else if (!searchRow && search) search.remove()

        let foot = document.getElementById(FOOTER_ID)
        if (foot && (foot.parentElement !== pane || lastFooterName !== name)) { foot.remove(); foot = null }
        if (!foot) { pane.appendChild(buildFooter(name)); lastFooterName = name }
        else if (pane.lastElementChild !== foot && pane.lastElementChild?.id !== SEARCH_ID) pane.appendChild(foot)
      }

      // Open bot: highlight, colour, placeholder and the floating name pill.
      const rows = roster ? roster.querySelectorAll('[data-roster-key]') : []
      let active = null
      for (const row of rows) {
        const on = /row-active-background/.test(row.className)
        if (on) active = row
        if (on !== row.classList.contains('bh-active')) row.classList.toggle('bh-active', on)
        rowState(row)
      }
      const botName = text(active?.querySelector('.truncate.font-medium'))
      const face = faceOf(active)
      const key = botName + '|' + (main ? 1 : 0) + '|' + (face ? face.getAttribute('src')?.length || face.outerHTML.length : 0)
      const pillNow = document.getElementById(PILL_ID)
      // Without a colour of its own the bot gets a neutral one, not the last bot's.
      const botFill = active ? colourOf(active) || '#777777' : null
      if (botFill && root.style.getPropertyValue('--bh-bot') !== botFill) root.style.setProperty('--bh-bot', botFill)
      if (key !== lastBot || (main && (!pillNow || pillNow.parentElement !== main))) {
        lastBot = key
        if (botName) root.style.setProperty('--bh-placeholder', JSON.stringify(`Message ${botName}`))
        let pill = document.getElementById(PILL_ID)
        if (main) {
          if (!pill || pill.parentElement !== main) {
            pill?.remove()
            pill = document.createElement('div')
            pill.id = PILL_ID
            pill.setAttribute('role', 'button')
            pill.title = 'Bot info'
            pill.onclick = toggleInfo
            main.appendChild(pill)
          }
          pill.replaceChildren()
          if (botName && active) {
            const pic = face?.cloneNode(true)
            if (pic) pill.appendChild(pic)
            const label = document.createElement('span')
            label.textContent = botName
            pill.appendChild(label)
          }
        }
      }

      if (main) {
        for (const c of main.querySelectorAll(TURN)) {
          markEmpty(c)

          // Questions: a set nobody answered is noise; an open form is its own card.
          const settled = c.querySelectorAll('[data-clarify-settled]')
          for (const q of settled) {
            const answers = q.querySelectorAll('[data-clarify-answer]')
            const none = answers.length > 0 && [...answers].every(a => a.classList.contains('italic'))
            if (none !== q.classList.contains('bh-unanswered')) q.classList.toggle('bh-unanswered', none)
          }
          const form = !!c.querySelector("[data-slot='clarify-inline']:not([data-clarify-settled])")
          if (form !== c.classList.contains('bh-widget')) c.classList.toggle('bh-widget', form)
        }
        typing(main)
        enter(main)
        clampLong(main)
        shapeComposer(main)
        const vp = main.querySelector("[data-slot='aui_thread-viewport']")
        if (vp) { const sc = vp.scrollTop > 4; if (sc !== vp.classList.contains('bh-scrolled')) vp.classList.toggle('bh-scrolled', sc) }
      }
      phoneSync(main)
    }

    // One pass per frame at most, however busy the stream gets.
    let queued = false
    const schedule = () => {
      if (queued) return
      queued = true
      requestAnimationFrame(() => { queued = false; sync() })
    }

    // Keep the Bots pane in front of Sessions (their tab strip is hidden).
    // Only when Sessions is actually on screen: a hidden sidebar hides both,
    // and that must stay hidden.
    const paneVis = id => (typeof host.paneVisibility === 'function' ? host.paneVisibility(id) : null)
    const botsVis = paneVis(BOTS_PANE)
    const sessionsVis = paneVis('sessions')
    const front = () => {
      if (botsVis && sessionsVis && !botsVis.get() && sessionsVis.get()) host.revealPane?.(BOTS_PANE)
    }
    if (sessionsVis) ctx.onDispose(sessionsVis.subscribe(on => { if (on) ctx.setTimeout(front, 50) }))
    ctx.setTimeout(front, 300)

    sync()
    // A new message lands: start its entrance and keep the typing row under it
    // before the browser paints, not a frame or two later.
    const landed = ms => {
      for (const m of ms) {
        // A fresh, still-empty bot bubble is hidden before it can paint.
        for (const n of m.addedNodes) {
          if (n.nodeType !== 1 || !n.closest('.bh-main')) continue
          const turn = n.closest(TURN)
          if (turn) markEmpty(turn)
          else for (const c of n.querySelectorAll(TURN)) markEmpty(c)
        }
        if (m.target.dataset?.slot !== 'aui_thread-content') continue
        for (const n of m.addedNodes) {
          if (n.nodeType !== 1 || n.dataset.slot !== 'aui_message-group') continue
          const main = m.target.closest('.bh-main')
          if (!main) continue
          groupAt = performance.now()
          enter(main)
          const groups = m.target.querySelectorAll(":scope > [data-slot='aui_message-group']")
          const last = groups[groups.length - 1]
          if (tRow && tRow.parentElement === m.target && last && tRow.previousElementSibling !== last) last.after(tRow)
        }
      }
      // The reply's first words replace the typing row in the same frame.
      const thread = tRow?.parentElement
      const main = thread?.closest('.bh-main')
      if (main && !main.querySelector("[data-slot='aui_response-loading'], [data-slot='aui_turn-activity']")) {
        const turn = tRow.previousElementSibling?.querySelector(`${TURN}:not(.bh-empty)`)
        if (turn?.textContent.trim()) { tRow.remove(); tRow = null }
      }
    }
    const observer = new MutationObserver(ms => { landed(ms); schedule() })
    observer.observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ['class'] })
    ctx.onDispose(() => {
      observer.disconnect()
      style.remove()
      for (const id of [FOOTER_ID, PILL_ID, SEARCH_ID]) document.getElementById(id)?.remove()
      document.querySelectorAll('.bh-label, .bh-effort, .bh-typing-row, .bh-more, .bh-drag, .bh-rowdots').forEach(el => el.remove())
      root.classList.remove('bh-proxy', 'bh-switch')
      document.querySelectorAll('[data-bh-state]').forEach(el => delete el.dataset.bhState)
      document.querySelectorAll('[data-roster-key]').forEach(el => el.style.removeProperty('--bh-row'))
      document.querySelectorAll('[data-bh-source]').forEach(el => el.removeAttribute('data-bh-source'))
      for (const c of ['bh-pane', 'bh-side', 'bh-main', 'bh-hidden', 'bh-info', 'bh-active', 'bh-empty', 'bh-search-row', 'bh-search-open',
        'bh-panel', 'bh-screen', 'bh-head', 'bh-jobs', 'bh-jobs-empty', 'bh-section', 'bh-section-head', 'bh-aside-off', 'bh-widget', 'bh-unanswered',
        'bh-long', 'bh-open', 'bh-multi', 'bh-overflow', 'bh-scrolled', 'bh-grow', 'bh-ran', 'bh-tabs', 'bh-enter']) {
        document.querySelectorAll('.' + c).forEach(el => el.classList.remove(c))
      }
      root.classList.remove('bh-flipped', 'bh-busy', 'bh-done')
      root.style.removeProperty('--bh-bot')
      root.style.removeProperty('--bh-placeholder')
    })

    const save = patch => {
      prefs.set({ ...prefs.get(), ...patch })
      ctx.storage.set('prefs', prefs.get())
      schedule()
    }

    ctx.registerSettingsPage?.({
      id: 'settings',
      title: 'Bot UI',
      icon: 'hubot',
      render: function Settings() {
        const { name, featuredBot } = useValue(prefs)
        const bots = [...document.querySelectorAll("[data-slot='bots-roster'] [data-roster-key]")].map(r => {
          const n = r.querySelector('.truncate.font-medium')
          const src = n?.dataset.bhSrc
          return { key: r.getAttribute('data-roster-key'), label: text(n) + (src ? ' · ' + src : '') }
        }).filter((b, i, all) => all.findIndex(o => o.key === b.key) === i)
        return jsxs('div', {
          className: 'flex flex-col gap-4',
          children: [
            jsxs('label', { className: 'flex flex-col gap-1 text-sm', children: [
              'Your name (sidebar footer)',
              jsx(Input, { value: name, onChange: e => save({ name: e.target.value }) })
            ] }),
            jsxs('label', { className: 'flex flex-col gap-1 text-sm', children: [
              'Bot at the top of the sidebar',
              jsxs('select', {
                className: 'desktop-input-chrome h-9 px-3 text-sm',
                style: { borderRadius: 12, paddingRight: 12, colorScheme: 'dark' },
                value: featuredBot,
                onChange: e => save({ featuredBot: e.target.value }),
                children: [
                  jsx('option', { value: '', children: 'Automatic (main bot, server first)' }),
                  ...bots.map(b => jsx('option', { value: b.key, children: b.label }, b.key)),
                  featuredBot && !bots.some(b => b.key === featuredBot)
                    ? jsx('option', { value: featuredBot, children: featuredBot }, featuredBot) : null
                ]
              })
            ] })
          ]
        })
      }
    })
  }
}
