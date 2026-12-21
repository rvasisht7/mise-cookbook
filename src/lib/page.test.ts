import { describe, expect, it } from 'vitest';
import { checkUrl, cleanSocialCaption, extractJsonLdRecipe, extractText, parsePage } from '../../supabase/functions/_shared/page.ts';

const wordpressRecipe = `<html><head><title>Best Birria Tacos - Some Blog</title>
<meta property="og:title" content="Best Birria Tacos" /><meta property="og:image" content="https://x.com/a.jpg" />
<script type="application/ld+json">{"@context":"https://schema.org","@graph":[{"@type":"WebPage","name":"x"},{"@type":["Recipe"],"name":"Birria Tacos &amp; Consommé","recipeYield":["6","6 servings"],"recipeCuisine":["Mexican"],"totalTime":"PT3H",
"recipeIngredient":["3 lb beef chuck","4 guajillo chiles","1 <b>onion</b>"],
"recipeInstructions":[{"@type":"HowToSection","name":"Braise","itemListElement":[{"@type":"HowToStep","text":"Toast the chiles."},{"@type":"HowToStep","text":"Simmer beef 3 hours."}]},{"@type":"HowToStep","text":"Dip tortillas and fry."}]}]}</script>
</head><body><nav>Home About</nav><p>My grandma's story...</p></body></html>`;

describe('reading recipe pages', () => {
  it('finds the structured recipe recipe sites embed, even inside @graph and sections', () => {
    const r = extractJsonLdRecipe(wordpressRecipe)!;
    expect(r.name).toBe('Birria Tacos & Consommé');
    expect(r.ingredients).toEqual(['3 lb beef chuck', '4 guajillo chiles', '1 onion']);
    expect(r.instructions).toEqual(['— Braise —', 'Toast the chiles.', 'Simmer beef 3 hours.', 'Dip tortillas and fry.']);
    expect(r.yield).toBe('6');
    expect(r.cuisine).toBe('Mexican');
  });

  it('falls back to readable page text when there is no structured recipe', () => {
    const html = `<html><head><title>Mom’s dal</title><script>var x=1</script><style>p{}</style></head><body><nav>menu</nav><h1>Dal</h1><p>1 cup lentils</p><p>Simmer &amp; stir</p></body></html>`;
    const p = parsePage(new URL('https://blog.example.com/dal'), html);
    expect(p.recipe).toBeUndefined();
    expect(p.text).toContain('1 cup lentils');
    expect(p.text).toContain('Simmer & stir');
    expect(p.text).not.toContain('var x');
    expect(p.text).not.toContain('menu');
  });

  it('pulls the caption out of an Instagram reel preview', () => {
    const html = `<meta property="og:title" content="Chef Kay on Instagram" /><meta property="og:description" content="12K likes, 340 comments - chefkay on December 3, 2026: &quot;15 minute garlic butter noodles 🍜 save this!&quot;" /><meta property="og:image" content="https://cdn/x.jpg">`;
    const p = parsePage(new URL('https://www.instagram.com/reel/ABC123/'), html);
    expect(p.social).toBe(true);
    expect(p.description).toBe('15 minute garlic butter noodles 🍜 save this!');
    expect(p.text).toBeUndefined();
    expect(cleanSocialCaption('Just a normal description')).toBe('Just a normal description');
  });

  it('refuses links to private or local addresses', () => {
    for (const bad of ['http://localhost:3000', 'http://127.0.0.1/x', 'http://192.168.1.10/', 'http://10.0.0.5', 'http://169.254.169.254/latest', 'ftp://x.com/a', 'file:///etc/passwd', 'http://printer.local', 'not a link', 'http://intranet/'])
      expect(() => checkUrl(bad), bad).toThrow();
    expect(checkUrl(' https://www.seriouseats.com/x ').hostname).toBe('www.seriouseats.com');
  });

  it('caps very long pages', () => {
    expect(extractText('<p>' + 'word '.repeat(10000) + '</p>', 500).length).toBeLessThanOrEqual(500);
  });
});
