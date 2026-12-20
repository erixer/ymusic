/**
 * Curated albums controller (`GET /api/albums`).
 * @param {{ albumRepository: import("../repositories/album.repository.js").AlbumRepository }} deps
 */
export function createAlbumController({ albumRepository }) {
  /**
   * @param {import("express").Request} _req
   * @param {import("express").Response} res
   * @param {import("express").NextFunction} next
   */
  async function listAlbums(_req, res, next) {
    try {
      const items = await albumRepository.listAlbums();
      res.json({ items });
    } catch (err) {
      next(err);
    }
  }

  return { listAlbums };
}
