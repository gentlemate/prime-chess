export default function (milliseconds: number): string {
    const totalSeconds: number = Math.floor(milliseconds / 1000);
    const hours: number = Math.floor(totalSeconds / 3600);
    const minutes: number = Math.floor(totalSeconds / 60) % 60;
    const seconds: string = String(totalSeconds % 60).padStart(2, "0");

    return hours > 0 ? `${hours}:${String(minutes).padStart(2, "0")}:${seconds}` : `${minutes}:${seconds}`;
}
