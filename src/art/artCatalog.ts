import { catalogFromFiles, type ArtCatalog } from '../domain/art';

/**
 * src/assets/art/ に置かれた画像を、ビルドのときに見つけて URL にする（ない画像を取りにいく通信は起きない）。
 * ファイル名と大きさの決まりは src/assets/art/README.md。
 */
const files = import.meta.glob<string>(['../assets/art/*', '!../assets/art/README.md'], {
  eager: true,
  query: '?url',
  import: 'default',
});

const found = catalogFromFiles(files);

/** 置かれている画像（キー → URL） */
export const artCatalog: ArtCatalog = found.catalog;

/** 決まりにない名前のファイル（つづりの間違いなど。テストで空であることを確かめる） */
export const unknownArtFiles: readonly string[] = found.unknown;
