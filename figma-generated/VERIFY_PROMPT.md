# Verification Prompt — OpenCode ke liye

Copy-paste ye prompt OpenCode mein jab bhi check karna ho ki sara kam hua hai ya nahi:

```
Aap meri figma-generated/ website project ko poori tarah check karo aur report do ki sara kam hua hai ya kuch baki hai. Yeh React + Vite + TypeScript + Tailwind CSS project hai (IT company e-commerce site). Brand name abhi 'DevCore' placeholder hai — asli name abhi user input se lena baki hai. Figma generation possible nahi hua tha (MCP tools unavailable).

Check in this order:

1. BUILD CHECK
   cd figma-generated && npm run build
   - Koi TypeScript error nahi hona chahiye
   - dist/ folder banani chahiye
   - Result: PASS ya FAIL likho

2. DEV SERVER CHECK
   npm run dev
   - Server port 3001 par start hona chahiye (3000 occupied hai)
   - http://localhost:3001/ khole, koi crash nahi hona chahiye
   - Browser console mein koi error nahi hona chahiye

3. ROUTES CHECK (React Router)
   Ye sab routes kaam karne chahiye, koi broken link nahi:
   /, /products, /solutions, /community, /resources, /pricing, /login, /signup, /design, /make, /contact
   - Header ke sab links valid routes par point karne chahiye
   - Footer ke sab links valid hone chahiye

4. BRANDING CHECK — kahan bhi 'Figma' nahi hona chahiye (siraf output/validation-report.md mention allow hai)
   Ye files check karo ki sab jagah 'DevCore' ho:
   src/components/layout/Header.tsx
   src/components/layout/Footer.tsx
   src/components/ui/Logo.tsx
   src/pages/Pricing.tsx
   src/pages/Solutions.tsx
   src/pages/Signup.tsx
   src/pages/Make.tsx
   src/pages/Community.tsx
   src/pages/Login.tsx
   src/pages/Design.tsx
   src/pages/Products.tsx
   src/pages/Resources.tsx
   src/components/home/AIAgentSection.tsx
   src/components/home/CommunityGrid.tsx
   src/components/home/DesignShowcase.tsx
   src/components/home/MakeSection.tsx
   src/data/products.ts
   src/data/pricing.ts
   src/data/testimonials.ts
   src/data/community.ts

5. DATA FILES CHECK
   products.ts, pricing.ts, testimonials.ts, community.ts — content IT e-commerce hona chahiye, Figma-related nahi

6. OUTPUT FILES CHECK
   output/design-plan.md — site name 'DevCore (placeholder)', source URL 'TBD'
   output/validation-report.md — build status PASS (stale FAIL report update karo)
   output/handoff.md — 11 routes, build PASSES

7. ACCESSIBILITY BASICS
   - Contrast ratio WCAG AA (4.5:1 body text, 3:1 large text)
   - Touch targets 44x44px minimum
   - Font size 12px/16px minimum mobile body

Final report do:
- Kya complete hai (verified)
- Kya pending hai (exact file names aur line numbers)
- Kya fix kiya gaya (agar kuch fix kiya toh)
- Build pass/ya fail hua exact output ke saath
```