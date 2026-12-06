// Public-safe categories only. Never return driver messages, URLs, SQL or credentials.
export function databaseFailureCode(error: unknown, depth=0): string {
 if(depth>4)return "DATABASE_UNAVAILABLE";
 const e=error as {code?:string;message?:string;cause?:unknown}|null;
 const text=`${e?.code||""} ${e?.message||""}`.toLowerCase();
 if(/unauthori[sz]ed|authentication|invalid.*token|token.*expired|jwt|status.?401|status.?403|sqlite_auth/.test(text))return "DATABASE_AUTHENTICATION";
 if(/enoent|enotdir/.test(text))return "DATABASE_MIGRATION_FILES";
 if(/no such table|no such column|syntax error|sqlite_error/.test(text))return "DATABASE_SCHEMA";
 if(/readonly|read.only|permission|eacces|eperm/.test(text))return "DATABASE_PERMISSIONS";
 if(/blocked|quota|limit exceeded|suspended|disabled/.test(text))return "DATABASE_PROVIDER_LIMIT";
 if(/url_|invalid url|unsupported.*scheme|database_url is required/.test(text))return "DATABASE_CONFIGURATION";
 if(/status.?400|status.?404/.test(text))return "DATABASE_ENDPOINT";
 if(/fetch failed|econn|enotfound|timeout|network|socket|status.?50[234]/.test(text))return "DATABASE_CONNECTION";
 if(e?.cause&&e.cause!==error)return databaseFailureCode(e.cause,depth+1);
 return "DATABASE_UNAVAILABLE";
}
export function databaseErrorDetails(error:unknown){
 const e=error as {code?:string;message?:string;cause?:unknown}|null;
 const known=["SERVER_ERROR","HTTP_SERVER_ERROR","SQLITE_AUTH","SQLITE_ERROR","SQLITE_BUSY","SQLITE_READONLY","URL_INVALID","URL_SCHEME_NOT_SUPPORTED","AUTH_TOKEN_INVALID","HRANA_PROTO_ERROR","SQL_INPUT_ERROR","SQL_PARSE_ERROR","CLIENT_CLOSED","TRANSACTION_CLOSED","TypeError","Error"];
 const code=known.includes(e?.code||"")?e!.code:undefined;
 const status=Number(e?.message?.match(/(?:HTTP (?:status|status code)|status:)\s*(\d{3})/i)?.[1])||undefined;
 return {driverCode:code,httpStatus:status};
}
