import crypto from "crypto";
import { rsaEncrypt, CULTURELAND_PUBLICKEY } from "./RSA";
import Keypad from "./Keypad";
import type { ServletData } from "./types";
import CulturelandError from "../CulturelandError";
import type FetchClient from "../request/FetchClient";

function parseKeyPositions(section: string, keyboard: "qwerty" | "number"): [number, number][] {
    const keys = section.split(keyboard + "Mobile.push(key);").slice(0, -1);
    return keys.map(key => {
        const point = key.match(/key\.addPoint\((\d+), (\d+)\);/);
        if (!point?.[1] || !point[2]) {
            throw new CulturelandError("ResponseError", "키패드 좌표를 찾을 수 없습니다.");
        }
        return [Number(point[1]), Number(point[2])];
    });
}

export class mTranskey {
    public sessionKey: Uint8Array;
    public transkeyUuid: string;
    public genSessionKey: string;
    public encryptedSessionKey: string;
    public allocationIndex: number;
    public constructor(public client: FetchClient) {
        this.transkeyUuid = crypto.randomBytes(32).toString("hex");
        this.genSessionKey = crypto.randomBytes(8).toString("hex");
        this.sessionKey = Uint8Array.from(this.genSessionKey, char => parseInt(char, 16));
        this.encryptedSessionKey = rsaEncrypt(this.genSessionKey, CULTURELAND_PUBLICKEY);
        this.allocationIndex = crypto.randomInt(2 ** 32 - 1);
    }

    /**
     * 트랜스키 서블릿 정보를 받아옵니다. `TK_requestToken` `initTime` `keyInfo`
     */
    public async getServletData(): Promise<ServletData> {
        // TK_requestToken
        const requestTokenResponse: string = await this.client
            .get("https://m.cultureland.co.kr/transkeyServlet?op=getToken&" + new Date().getTime())
            .then(res => res.text());

        const requestToken = requestTokenResponse.match(/var TK_requestToken=([\d-]+);/)?.[1] ?? "0";

        // initTime
        const initTimeResponse: string = await this.client
            .get("https://m.cultureland.co.kr/transkeyServlet?op=getInitTime")
            .then(res => res.text());

        const initTime = initTimeResponse.match(/var initTime='([\d-]+)';/)?.[1] ?? "0";

        // keyInfo (키 좌표)
        const keyPositions: string = await this.client
            .post(
                "https://m.cultureland.co.kr/transkeyServlet",
                new URLSearchParams({
                    op: "getKeyInfo",
                    key: this.encryptedSessionKey,
                    transkeyUuid: this.transkeyUuid,
                    useCert: "true",
                    TK_requestToken: requestToken,
                    mode: "Mobile"
                })
            )
            .then(res => res.text());

        const [qwerty, number] = keyPositions.split("var numberMobile = new Array();");
        if (qwerty === undefined || number === undefined) {
            throw new CulturelandError("ResponseError", "키패드 정보를 찾을 수 없습니다.");
        }

        return {
            requestToken,
            initTime,
            keyInfo: {
                qwerty: parseKeyPositions(qwerty, "qwerty"),
                number: parseKeyPositions(number, "number")
            }
        };
    }

    /**
     * 트랜스키 서블릿 정보를 바탕으로 키패드를 생성합니다.
     * @param servletData 트랜스키 서블릿 정보 `TK_requestToken` `initTime` `keyInfo`
     * @param keyboardType 키보드 종류 (`qwerty` | `number`)
     * @param name 키패드 아이디 (`txtScr14`)
     * @param inputName 키패드 이름 (`scr14`)
     * @param fieldType 키패드 종류 (`password`)
     * @returns Keypad
     */
    public createKeypad(
        servletData: ServletData,
        keyboardType: "qwerty" | "number",
        name: string,
        inputName: string,
        fieldType = "password"
    ) {
        return new Keypad(this, servletData, keyboardType, name, inputName, fieldType);
    }
}

export default mTranskey;
