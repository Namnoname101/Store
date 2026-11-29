import { describe, it, expect, vi, afterEach } from "vitest";
import { NextRequest } from "next/server";
import {
  normalizeLocketUsername,
  parseLocketPublicProfileHtml,
} from "@/lib/locket-username";
import { POST } from "@/app/api/locket/verify-username/route";

describe("Locket Username Verification", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("normalizes plain username, @username, and locket.cam links", () => {
    expect(normalizeLocketUsername("@dai_truong")).toEqual({
      valid: true,
      username: "dai_truong",
    });
    expect(normalizeLocketUsername("https://locket.cam/dai_truong")).toEqual({
      valid: true,
      username: "dai_truong",
    });
    expect(normalizeLocketUsername("  bad user  ").valid).toBe(false);
    expect(normalizeLocketUsername("").valid).toBe(false);
  });

  it("parses avatar URL, UID, initials, and displayName from locket.cam HTML", () => {
    const htmlWithAvatar = `
      <html><body>
        <img class="profile-pic-img" src="https://cdn2.locketcamera.com/v0/b/locket-img/o/users%2FDBTGB2zBxiPW3Zv7HW8R3EPEBnG3%2Fpublic%2Fprofile_pic.webp?alt=media&amp;token=abc123" />
        <h2 class="title">Add me on Locket</h2>
      </body></html>
    `;
    const parsed = parseLocketPublicProfileHtml(htmlWithAvatar, "dai_truong");
    expect(parsed.username).toBe("dai_truong");
    expect(parsed.avatarUrl).toBe(
      "https://cdn2.locketcamera.com/v0/b/locket-img/o/users%2FDBTGB2zBxiPW3Zv7HW8R3EPEBnG3%2Fpublic%2Fprofile_pic.webp?alt=media&token=abc123"
    );
    expect(parsed.uid).toBe("DBTGB2zBxiPW3Zv7HW8R3EPEBnG3");
    expect(parsed.displayName).toBeNull();
    expect(parsed.profileUrl).toBe("https://locket.cam/dai_truong");

    const htmlWithInitials = `
      <html><body>
        <p class="profile-pic-initials">SK</p>
        <h2 class="title">Add Minh Khoa on Locket</h2>
      </body></html>
    `;
    const parsedInit = parseLocketPublicProfileHtml(htmlWithInitials, "minhkhoa");
    expect(parsedInit.avatarUrl).toBeNull();
    expect(parsedInit.initials).toBe("SK");
    expect(parsedInit.displayName).toBe("Minh Khoa");
  });

  it("POST /api/locket/verify-username returns exists=true with profile on 200 and exists=false on 404", async () => {
    vi.spyOn(globalThis, "fetch")
      .mockResolvedValueOnce(
        new Response(
          `<img class="profile-pic-img" src="https://cdn2.locketcamera.com/v0/b/locket-img/o/users%2FUID1234567890ABCDEF12345%2Fpublic%2Fprofile_pic.webp?alt=media&amp;token=tok" /><h2 class="title">Add me on Locket</h2>`,
          { status: 200 }
        )
      )
      .mockResolvedValueOnce(
        new Response(`<title>Page Not Found</title>`, { status: 404 })
      );

    const okReq = new NextRequest("http://localhost:3000/api/locket/verify-username", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ username: "@real_user_test_1" }),
    });
    const okRes = await POST(okReq);
    const okData = await okRes.json();
    expect(okRes.status).toBe(200);
    expect(okData.ok).toBe(true);
    expect(okData.exists).toBe(true);
    expect(okData.profile.username).toBe("real_user_test_1");
    expect(okData.profile.avatarUrl).toContain("profile_pic.webp?alt=media&token=tok");

    const missReq = new NextRequest("http://localhost:3000/api/locket/verify-username", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ username: "missing_user_test_99" }),
    });
    const missRes = await POST(missReq);
    const missData = await missRes.json();
    expect(missRes.status).toBe(200);
    expect(missData.ok).toBe(true);
    expect(missData.exists).toBe(false);
    expect(missData.error).toContain("Không tìm thấy");
  });
});
