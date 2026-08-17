# IndiRoute Design System

## Direction

Premium Indian editorial commerce: warm, tactile, trustworthy and unmistakably rooted in India without festival clichés or generic SaaS styling.

Design dials: variance 9/10, motion 8/10, density 4/10.

## Palette

| Role | Value | Use |
|---|---:|---|
| Deep indigo | `#071A3D` | Headers, calculator, trust surfaces |
| Indigo light | `#102D5C` | Secondary dark surfaces |
| Handmade paper | `#F8F0DF` | Primary background |
| Paper light | `#FFFAF0` | Cards and reading surfaces |
| Saffron | `#F2A900` | Primary CTA and route highlights |
| Marigold | `#FFC83D` | Dark-surface highlights |
| Vermilion | `#D94A2B` | Section contrast and key labels |
| Peacock | `#087F78` | Success and assurance |
| Ink | `#14213D` | Main text |
| Muted ink | `#655F55` | Supporting text |
| Warm border | `#D9C8AA` | Dividers and card boundaries |

## Typography

- Display: Iowan Old Style, Palatino Linotype, Baskerville, Georgia, serif.
- Interface/body: Avenir Next, Segoe UI, Arial, sans-serif.
- Headlines use tight editorial spacing and 0.82–0.98 line-height.
- Labels use 8–10px uppercase, 0.15–0.21em letter spacing.
- Body copy never below 12px except metadata labels.

## Visual Language

- Cinematic, full-bleed editorial chapters with image-led atmosphere and clear copy zones.
- Asymmetric editorial grids, visible warm borders, and confident color blocks.
- Indian block-print geometry and paper texture through lightweight CSS patterns.
- Generated product imagery must show real Indian objects with no brand labels or embedded text.
- Cultural colour and material cues should feel modern and inclusive, not costume-like.
- Use Lucide icons only; never use emoji as UI icons.

## Interaction

- Buttons are rectangular with minimal rounding; primary CTAs use saffron on indigo text.
- Minimum control height: 44px.
- Hover movement is limited to 2px and never causes layout shift.
- Motion uses a restrained hierarchy: cinematic hero depth, small ambient objects, and one-time scroll reveals.
- Decorative pointer parallax is limited to the hero and must never affect text or controls.
- A visible pause-motion control is required whenever ambient animation is present.
- All motion stops under `prefers-reduced-motion: reduce`.
- Visible 3px marigold focus rings on links, buttons, inputs and selects.

## Responsive

- 375px: single-column story, calculator and service layout.
- 768px: two-column journey grid; mobile navigation.
- 1024px: compact desktop layout.
- 1440px: full asymmetric editorial composition.
- Never allow horizontal page scroll.

## Core Page Pattern

1. Haryana-origin ribbon and conversion header
2. Emotional hero with free-address CTA
3. Indian shopping category strip
4. Full-bleed emotional manifesto chapter
5. Four-step route
6. Cartographic shipping-ticket calculator
7. Shop & Ship / Assisted Purchase bento
8. Image-led packing and trust chapter
9. Final address CTA
10. India-to-world footer route

## Avoid

- Generic gradient SaaS cards
- Blue/orange template styling without cultural material cues
- Fake testimonials, customer counts or savings claims
- Excessive pill components
- Emoji icons
- Scroll-jacking, text parallax or animation without a pause/reduced-motion path
- Low-contrast beige-on-beige copy
