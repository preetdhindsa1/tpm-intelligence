import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { DEMO_CHAPTERS, DEMO_LENGTH, DEMO_MEDIA } from "@/lib/front";
import { DemoWalkthrough } from "./DemoWalkthrough";

afterEach(cleanup);

describe("DemoWalkthrough", () => {
  it("renders the embedded video with poster, MP4 source, WebVTT captions, and honest duration metadata", () => {
    const { container } = render(<DemoWalkthrough tourHref="/projects/kubernetes/releases/v1.38" />);

    const video = container.querySelector("video");
    expect(video).not.toBeNull();
    expect(video?.hasAttribute("controls")).toBe(true);
    expect(video?.getAttribute("preload")).toBe("metadata");
    expect(video?.getAttribute("poster")).toBe(DEMO_MEDIA.poster);

    const source = container.querySelector("video source");
    expect(source?.getAttribute("src")).toBe(DEMO_MEDIA.src);
    expect(source?.getAttribute("type")).toBe("video/mp4");

    const track = container.querySelector("video track");
    expect(track?.getAttribute("kind")).toBe("captions");
    expect(track?.getAttribute("src")).toBe(DEMO_MEDIA.captions);
    expect(track?.getAttribute("srclang")).toBe("en");

    expect(screen.getByRole("heading", { name: new RegExp(`See it end to end in ${DEMO_LENGTH}`) })).toBeTruthy();
    expect(screen.getByText(new RegExp(`Duration ${DEMO_LENGTH}`))).toBeTruthy();
    expect(screen.getByRole("link", { name: /Prefer to explore\? Try it live/ })).toBeTruthy();
  });

  it("seeks and plays the video when a chapter button is clicked, and syncs active chapter on timeupdate", () => {
    const { container } = render(<DemoWalkthrough tourHref="/projects/kubernetes/releases/v1.38" />);
    const video = container.querySelector("video") as HTMLVideoElement;
    const playSpy = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(video, "play", { value: playSpy, configurable: true });

    const buttons = screen.getAllByRole("button");
    expect(buttons).toHaveLength(DEMO_CHAPTERS.length);
    expect(buttons[0].getAttribute("aria-pressed")).toBe("true");
    expect(buttons[2].getAttribute("aria-pressed")).toBe("false");

    fireEvent.click(buttons[2]);
    expect(video.currentTime).toBe(DEMO_CHAPTERS[2].seconds);
    expect(playSpy).toHaveBeenCalledTimes(1);
    expect(buttons[2].getAttribute("aria-pressed")).toBe("true");
    expect(buttons[0].getAttribute("aria-pressed")).toBe("false");

    fireEvent.click(buttons[4]);
    expect(video.currentTime).toBe(DEMO_CHAPTERS[4].seconds);
    expect(playSpy).toHaveBeenCalledTimes(2);
    expect(buttons[4].getAttribute("aria-pressed")).toBe("true");

    video.currentTime = 30;
    fireEvent.timeUpdate(video);
    expect(buttons[1].getAttribute("aria-pressed")).toBe("true");
    expect(buttons[4].getAttribute("aria-pressed")).toBe("false");
  });
});
