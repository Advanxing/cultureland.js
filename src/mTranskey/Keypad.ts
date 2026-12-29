import crypto from "crypto";
import { Jimp, type JimpInstance, JimpMime } from "jimp";
import Seed from "./Seed";
import type mTranskey from "./Transkey";
import type { ServletData } from "./types";

const specialChars = [..."`~!@#$%^&*()-_=+[{]}\\|;:/?,<.>'\"+-*/"];
const lowerChars = [..."1234567890qwertyuiopasdfghjklzxcvbnm"];
const lowerKeyBlankHash = "0472862dc038fb09429696bc186517be";
const numberKeyHashes = [
    "849f0032b6d28eed8a62eafcf107df10", // 0
    "64b7dc6c955099fd56ebe741d4a4b125", // 1
    "30cd8f2a83c30a84dd4a16c9f4ae860d", // 2
    "4637858b53160b14d4a75c019e0c4784", // 3
    "43cd3c2acc856df740bb3a4c47ff02cc", // 4
    "854ed29e61fd4b131262482e50f08924", // 5
    "02d47af30dc90e0f2ac42a2e9ebd3eca", // 6
    "00338582aa6b100e82f88d5228eebae6", // 7
    "6b32496e557d291feee460d580cb681c", // 8
    "a373165cf569770f57ef53bb47937c49", // 9
    "cf40a1de3f93b4a025409b5efa5aa210" // blank
];

export class Keypad {
    public keyIndex = "";
    public constructor(
        public mTranskey: mTranskey,
        public servletData: ServletData,
        public keyboardType: "qwerty" | "number",
        public name: string,
        public inputName: string,
        public fieldType: string
    ) {}

    /**
     * 비밀번호를 키패드 배열에 따라 암호화합니다.
     * @param pw 비밀번호
     * @param layout 키패드 배열
     * @returns 암호화된 비밀번호
     */
    public encryptPassword(pw: string, layout: number[]) {
        let encrypted = "";

        for (const val of pw.split("")) {
            const geo =
                this.servletData.keyInfo[this.keyboardType][
                    layout.indexOf(
                        specialChars.includes(val) // val이 특수문자라면
                            ? specialChars.indexOf(val) // 특수문자 키보드에서 val의 위치
                            : this.keyboardType === "qwerty" // qwerty 키보드라면
                              ? lowerChars.indexOf(val.toLowerCase()) // qwerty 키보드에서 val의 위치
                              : parseInt(val) // 숫자 키보드에서 val의 위치
                    )
                ];
            if (!geo) throw new Error("ERROR_GEO_NOT_FOUND"); // 키패드에 존재하지 않는 키

            let geoString = geo.join(" ");
            if (this.keyboardType === "qwerty") {
                // qwerty 키보드라면
                if (specialChars.includes(val)) geoString = "s " + geo.join(" "); // 특수문자라면
                else if (val === val.toUpperCase()) geoString = "u " + geo.join(" "); // 대문자라면
                else geoString = "l " + geo.join(" "); // 소문자 또는 숫자라면
            }

            encrypted += "$" + Seed.SeedEnc(geoString, this.mTranskey.sessionKey);
        }

        return {
            encrypted,
            encryptedHmac: crypto.createHmac("sha256", this.mTranskey.genSessionKey).update(encrypted).digest("hex")
        };
    }

    /**
     * 키패드 사진을 분석하여 키패드 배열을 가져옵니다.
     * @returns 키패드 배열
     */
    public async getKeypadLayout() {
        this.keyIndex = await this.mTranskey.client
            .post(
                "https://m.cultureland.co.kr/transkeyServlet",
                new URLSearchParams({
                    op: "getKeyIndex",
                    name: this.name,
                    keyType: this.keyboardType === "qwerty" ? "lower" : "single",
                    keyboardType: `${this.keyboardType}Mobile`,
                    fieldType: this.fieldType,
                    inputName: this.inputName,
                    parentKeyboard: "false",
                    transkeyUuid: this.mTranskey.transkeyUuid,
                    exE2E: "false",
                    TK_requestToken: this.servletData.requestToken,
                    allocationIndex: this.mTranskey.allocationIndex.toString(),
                    keyIndex: this.keyIndex,
                    initTime: this.servletData.initTime,
                    talkBack: "true"
                })
            )
            .then(res => res.text());

        const keyImageBuffer = await this.mTranskey.client
            .get(
                "https://m.cultureland.co.kr/transkeyServlet?" +
                    new URLSearchParams({
                        op: "getKey",
                        name: this.name,
                        keyType: this.keyboardType === "qwerty" ? "lower" : "single",
                        keyboardType: `${this.keyboardType}Mobile`,
                        fieldType: this.fieldType,
                        inputName: this.inputName,
                        parentKeyboard: "false",
                        transkeyUuid: this.mTranskey.transkeyUuid,
                        exE2E: "false",
                        TK_requestToken: this.servletData.requestToken,
                        allocationIndex: this.mTranskey.allocationIndex.toString(),
                        keyIndex: this.keyIndex,
                        initTime: this.servletData.initTime
                    })
            )
            .then(res => res.arrayBuffer());

        const keyImage = await Jimp.read(Buffer.from(keyImageBuffer));
        const keys: JimpInstance[] = [];

        for (let y = 0; y < (this.keyboardType === "qwerty" ? 4 : 3); y++) {
            // 키패드 세로 칸만큼 반복
            for (let x = 0; x < (this.keyboardType === "qwerty" ? 11 : 4); x++) {
                // 키패드 가로 칸만큼 반복
                if (
                    this.keyboardType === "qwerty" && // qwerty 키보드라면
                    ((x === 0 && y === 3) || // shift
                        ((x === 9 || x === 10) && y === 3)) // backspace
                )
                    continue; // 불필요한 키는 건너뛰기

                const img = keyImage.clone().crop({
                    x: this.keyboardType === "qwerty" ? x * 54 + 22 : x * 160 + 70, // x 좌표
                    y: this.keyboardType === "qwerty" ? y * 80 + 30 : y * 102 + 45, // y 좌표
                    w: this.keyboardType === "qwerty" ? 15 : 20, // 너비
                    h: this.keyboardType === "qwerty" ? 45 : 25 // 높이
                }); // 키패드 칸의 중앙만 남게 사진을 잘라냄

                keys.push(img);
            }
        }

        const layout: number[] = [];
        let i = 0;
        for (const key of keys) {
            const keyHash = crypto.hash("md5", key.bitmap.data);

            if (this.keyboardType === "qwerty") {
                if (keyHash === lowerKeyBlankHash) layout.push(-1); // 빈 칸
                else layout.push(i++);
            } else layout.push(numberKeyHashes.indexOf(keyHash)); // 사진의 해시를 이용해 어떤 키인지 찾아냄
        }

        return layout;
    }
}

export default Keypad;
