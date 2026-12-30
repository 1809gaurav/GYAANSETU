import assert from "node:assert/strict";
import { test } from "node:test";
import { VIDEO_PLAYLISTS } from "../client/src/features/lessons/playlists";

test("video playlist data contains the supplied YouTube links", () => {
  assert.deepEqual(
    VIDEO_PLAYLISTS.filter((playlist) => playlist.url).map(({ title, url }) => [
      title,
      url,
    ]),
    [
      [
        "Maths Playlist",
        "https://youtube.com/playlist?list=PLQYgCxDYkIswP64osjQ2GB5l1zJpfEZ2p",
      ],
      [
        "GK Playlist",
        "https://youtube.com/playlist?list=PL53WOhqfIvD6WiKM0DNvV9q-juzaCFChD",
      ],
      [
        "English Playlist",
        "https://youtube.com/playlist?list=PLmrfuXtxLLHN5R1JprKmvacY_7RftGxXy",
      ],
    ],
  );
});

test("Reasoning is unavailable rather than linked to invented content", () => {
  assert.deepEqual(
    VIDEO_PLAYLISTS.find((playlist) => playlist.id === "reasoning"),
    { id: "reasoning", title: "Reasoning", url: null },
  );
});
