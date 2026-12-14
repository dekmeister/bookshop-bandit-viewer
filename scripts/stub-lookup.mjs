/** Stand-in for Open Library's ISBN search, so checks never leave the machine. */
export async function stubLookup(target) {
  const books = {
    '9780143111597': { key: '/works/OL59800W', title: 'The Left Hand of Darkness', author_name: ['Ursula K. Le Guin'] },
    '9781408891384': { key: '/works/OL20893680W', title: 'Piranesi', author_name: ['Susanna Clarke'] },
    '9780141439518': { key: '/works/OL66554W', title: 'Pride and Prejudice', author_name: ['Jane Austen'] },
  };
  await target.route('https://openlibrary.org/search.json*', (route) => {
    const book = books[new URL(route.request().url()).searchParams.get('isbn')];
    return route.fulfill({
      json: { docs: book ? [book] : [] },
      headers: { 'access-control-allow-origin': '*' },
    });
  });
}
