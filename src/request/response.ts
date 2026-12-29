import CulturelandError from "../CulturelandError";

export function invalidResponse(): never {
    throw new CulturelandError("ResponseError", "잘못된 응답이 반환되었습니다.");
}

// 일부 응답은 JSON 문자열을 필드 안에 한 번 더 담아 보냅니다.
export async function readJson(source: Response | string): Promise<unknown> {
    try {
        return typeof source === "string" ? JSON.parse(source) : await source.json();
    } catch (error) {
        if (error instanceof SyntaxError) invalidResponse();
        throw error;
    }
}

export function assertObject(value: unknown): asserts value is Record<string, unknown> {
    if (typeof value !== "object" || value === null || Array.isArray(value)) invalidResponse();
}

export async function readObject(response: Response) {
    const data = await readJson(response);
    assertObject(data);
    return data;
}

export function checkLookup(message: unknown, expected: "성공" | "정상") {
    if (message === expected) return;
    if (typeof message === "string" && message) throw new CulturelandError("LookupError", message);
    invalidResponse();
}

export function assertStrings<K extends string>(
    value: unknown,
    ...fields: K[]
): asserts value is Record<string, unknown> & Record<K, string> {
    assertObject(value);
    for (const field of fields) {
        if (typeof value[field] !== "string") invalidResponse();
    }
}

// 사용 내역과 구매 내역에서 실제로 읽는 item 필드만 검증합니다.
export function readItems<K extends string>(rows: unknown, ...fields: K[]): Record<K, string>[] {
    if (!Array.isArray(rows)) invalidResponse();
    return rows.map((row: unknown) => {
        assertObject(row);
        const item = row.item;
        assertStrings(item, ...fields);
        return item;
    });
}
