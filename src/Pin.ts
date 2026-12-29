import CulturelandError from "./CulturelandError";
import type { CulturelandPinParts } from "./types";

/**
 * 핀번호를 관리하는 클래스입니다.
 * 핀번호 포맷팅에 사용됩니다.
 */
export class Pin {
    private _parts: CulturelandPinParts;

    /**
     * 핀번호를 자동으로 포맷팅합니다.
     * 핀번호가 유효하지 않은 경우 PinValidationError가 발생합니다.
     * @param pin 상품권의 핀번호
     * @example
     * // 올바른 핀번호일 경우:
     * const pin = new Pin("3110-0123-4567-8901"); // new Pin("3110", "0123", "4567", "8901"), new Pin(["3110", "0123", "4567", "8901"])
     * console.log(pin.parts); // Output: ["3110", "0123", "4567", "8901"]
     *
     * // 올바르지 않은 핀번호일 경우:
     * const pin = new Pin("swasd------"); // CulturelandError [PinValidationError]: 존재하지 않는 상품권입니다.
     */
    public constructor(pin: string);
    public constructor(pin: CulturelandPinParts);
    public constructor(pinPart1: string, pinPart2: string, pinPart3: string, pinPart4: string);
    public constructor(pin: string | CulturelandPinParts, part2?: string, part3?: string, part4?: string) {
        if (pin instanceof Array) pin = pin.join("-");
        else if (part4) pin = `${pin}-${part2}-${part3}-${part4}`;
        const parts = Pin.format(pin);
        if (!parts) throw new CulturelandError("PinValidationError", "존재하지 않는 상품권입니다.");
        this._parts = parts;
    }

    /**
     * 포맷팅이 완료된 핀번호입니다.
     * @example
     * const pin = new Pin("3110-0123-4567-8901");
     * console.log(pin.parts); // Output: ["3110", "0123", "4567", "8901"]
     */
    public get parts() {
        return this._parts;
    }

    /**
     * 핀번호를 string으로 반환합니다.
     * @example
     * const pin = new Pin("3110-0123-4567-8901");
     * console.log(pin.toString()); // Output: "3110-0123-4567-8901"
     */
    public toString(): string {
        return this.parts.join("-");
    }

    /**
     * 핀번호를 CulturelandPinParts 형식으로 포매팅합니다.
     */
    public static format(pin: string): CulturelandPinParts | null {
        const match = pin.match(/(\d{4})\D*(\d{4})\D*(\d{4})\D*(\d{6}|\d{4})/);
        if (!match) return null;
        const [, first, second, third, last] = match;
        if (!first || !second || !third || !last) return null;

        if (last.length === 4) {
            // 16자리 컬쳐랜드상품권
            if (!/^(416|4180|31[1-9])/.test(first)) return null;
        } else {
            // 18자리 문화상품권은 2~5로 시작하되 41로 시작할 수 없습니다.
            if (!/^[2-5]/.test(first) || first.startsWith("41")) return null;
        }

        return [first, second, third, last];
    }

    /**
     * 핀번호의 유효성을 검증합니다.
     * 존재할 수 없는 핀번호를 검사하여 불필요한 요청을 사전에 방지합니다.
     * @param pin 상품권의 핀번호
     * @returns 핀번호 유효 여부
     */
    public static validateClientSide(pin: string) {
        return Pin.format(pin) !== null;
    }
}

export default Pin;
