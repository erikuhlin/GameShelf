import test from 'node:test';
import assert from 'node:assert/strict';
import {
  extractBestImageFromXml,
  upgradeNewsImageUrl,
  isLikelyLowResImageUrl,
} from './newsImage';

test('newsImage: Hookshot Media picks large.jpg over small.jpg thumbnail and upgrades cached URLs', () => {
  const xml = `
    <item>
      <media:thumbnail url="https://images.nintendolife.com/ec365fcfcfd55/small.jpg" />
      <media:content url="https://images.nintendolife.com/ec365fcfcfd55/large.jpg" medium="image" type="image/jpeg" />
    </item>
  `;
  assert.equal(
    extractBestImageFromXml(xml),
    'https://images.nintendolife.com/ec365fcfcfd55/large.jpg'
  );
  assert.equal(
    upgradeNewsImageUrl('https://images.pushsquare.com/ebc7dd6d950aa/small.jpg'),
    'https://images.pushsquare.com/ebc7dd6d950aa/large.jpg'
  );
  assert.equal(
    upgradeNewsImageUrl('https://images.purexbox.com/13c55da921582/medium.png'),
    'https://images.purexbox.com/13c55da921582/large.png'
  );
  assert.equal(
    upgradeNewsImageUrl('https://images.nintendolife.com/abc/300x169.jpg'),
    'https://images.nintendolife.com/abc/large.jpg'
  );
});

test('newsImage: Nintendo Everything picks full image over -150x84 thumbnail and strips suffix', () => {
  const xml = `
    <item>
      <media:thumbnail url="https://nintendoeverything.com/wp-content/uploads/Zelda-150x84.jpg"/>
      <media:content url="https://nintendoeverything.com/wp-content/uploads/Zelda.jpg" medium="image" type="image/jpeg"/>
    </item>
  `;
  assert.equal(
    extractBestImageFromXml(xml),
    'https://nintendoeverything.com/wp-content/uploads/Zelda.jpg'
  );
  assert.equal(
    upgradeNewsImageUrl('https://nintendoeverything.com/wp-content/uploads/Zelda-150x84.jpg'),
    'https://nintendoeverything.com/wp-content/uploads/Zelda.jpg'
  );
});

test('newsImage: GameSpot upgrades ?w=300 to ?w=1280 and screen_tiny to screen_kubrick', () => {
  assert.equal(
    upgradeNewsImageUrl('https://www.gamespot.com/wp-content/uploads/2026/12/scene.jpg?w=300'),
    'https://www.gamespot.com/wp-content/uploads/2026/12/scene.jpg?w=1280'
  );
  assert.equal(
    upgradeNewsImageUrl('https://www.gamespot.com/a/uploads/screen_tiny/1234/image.jpg'),
    'https://www.gamespot.com/a/uploads/screen_kubrick/1234/image.jpg'
  );
});

test('newsImage: Gamer Network decodes &amp; and upgrades width=690 to width=1200', () => {
  const xml = `
    <item>
      <media:content medium="image" url="https://assetsio.gnwcdn.com/bioshock-big-daddy.jpeg?width=690&amp;quality=85&amp;format=jpg&amp;auto=webp"/>
    </item>
  `;
  assert.equal(
    extractBestImageFromXml(xml),
    'https://assetsio.gnwcdn.com/bioshock-big-daddy.jpeg?width=1200&quality=85&format=jpg&auto=webp'
  );
});

test('newsImage: PlayStation Blog skips placeholder.svg and picks 4K Flickr image', () => {
  const xml = `
    <item>
      <img src="https://blog.playstation.com/content/themes/playstation-2018/images/placeholder.svg" data-srcset="https://i.ytimg.com/vi/fO9nLtc4ej8/default.jpg 120w, https://i.ytimg.com/vi/fO9nLtc4ej8/mqdefault.jpg 320w" />
      <img decoding="async" src="https://live.staticflickr.com/65535/55710414725_5be7c81a97_4k.jpg" alt="">
    </item>
  `;
  assert.equal(
    extractBestImageFromXml(xml),
    'https://live.staticflickr.com/65535/55710414725_5be7c81a97_4k.jpg'
  );
});

test('newsImage: Siliconera preserves ?resize= query parameter without stripping', () => {
  const url = 'https://www.siliconera.com/wp-content/uploads/2026/12/sqex-11274-6-001.jpg?resize=830%2C704';
  assert.equal(upgradeNewsImageUrl(url), url);
});

test('newsImage: Future Publishing upgrades -320-80.jpg to -1200-80.jpg and keeps -1920-80.jpg', () => {
  assert.equal(
    upgradeNewsImageUrl('https://cdn.mos.cms.futurecdn.net/GMxEZkTgBiWqxWpdeuWULb-320-80.jpg'),
    'https://cdn.mos.cms.futurecdn.net/GMxEZkTgBiWqxWpdeuWULb-1200-80.jpg'
  );
  assert.equal(
    upgradeNewsImageUrl('https://cdn.mos.cms.futurecdn.net/GMxEZkTgBiWqxWpdeuWULb-1920-80.jpg'),
    'https://cdn.mos.cms.futurecdn.net/GMxEZkTgBiWqxWpdeuWULb-1920-80.jpg'
  );
});

test('newsImage: IGN legacy BioShock thumbnail upgrades http->https, strips -136x77, and flags low-res', () => {
  const xml = `
    <item>
      <img src="https://oyster.ignimgs.com/wordpress/stg.ign.com/2013/03/BioshockInfinite_032013_176-136x77.jpg"/>
      <media:content type="image/jpeg" url="http://oyster.ignimgs.com/wordpress/stg.ign.com/2013/03/BioshockInfinite_032013_176-136x77.jpg"/>
    </item>
  `;
  const upgraded = extractBestImageFromXml(xml);
  assert.equal(
    upgraded,
    'https://oyster.ignimgs.com/wordpress/stg.ign.com/2013/03/BioshockInfinite_032013_176.jpg'
  );
  assert.equal(isLikelyLowResImageUrl(upgraded), true);
  assert.equal(
    isLikelyLowResImageUrl('https://assets-prd.ignimgs.com/2026/12/21/crusader-kings-3.jpg'),
    false
  );
});
