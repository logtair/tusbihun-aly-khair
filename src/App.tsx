
import { useCallback, useEffect, useState } from 'react';
import { verifyTelegramUser } from './telegram-auth';
import { supabase } from './lib/supabase';
import {
  House, Search, Plus, Bookmark, BookmarkCheck, CircleUserRound, Heart,
  MessageCircle, ShieldCheck, Bell, MoreHorizontal,
  Send, ImagePlus, Trash2, Pencil, Save,
  Users, Ban, CheckCircle, RefreshCw, Sun, Moon, BookOpen
} from 'lucide-react';

type Post = {
  id: string;
  userId: string;
  text: string;
  author: string;
  authorAvatar: string | null;
  category: string;
  likes: number;
  comments: number;
  liked?: boolean;
  bookmarked?: boolean;
  image?: string;
};

type PostComment = {
  id: string;
  postId: string;
  userId: string;
  content: string;
  author: string;
  authorAvatar: string | null;
  createdAt: string;
};

type Profile = {
  id: string;
  username: string | null;
  first_name: string | null;
  last_name: string | null;
  avatar_url: string | null;
  role: string;
  status?: string | null;
  display_name: string | null;
  bio: string | null;
};

type AdminMember = Profile;

type Tab =
  | 'Лента'
  | 'Поиск'
  | 'Создать'
  | 'Подборки'
  | 'Профиль'
  | 'Админ';

type MemberAction = {
  userId: string;
  action: 'block' | 'unblock';
};

const allowedImageTypes = [
  'image/jpeg',
  'image/png',
  'image/webp'
];

const adminRoles = ['SUPER_ADMIN', 'ADMIN', 'MODERATOR'];

// Прозрачные декоративные элементы встроены прямо в файл,
// поэтому отдельно загружать изображения в public не нужно.
const sakuraBranchSvg = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 460 363"><path fill="#C99A32" fill-rule="evenodd" d="M228,345 229,351 230,346ZM429,335 425,339 426,346 429,346ZM319,333 320,332 322,335 320,336ZM335,325 336,324 337,326 336,327ZM439,323 439,327 442,328 443,325ZM415,311 421,312 416,316 420,318 418,321 417,319 412,319ZM435,304 438,308 437,311 435,310ZM438,305 439,302 441,304 439,306ZM440,301 433,304 433,313 438,315 440,314 439,311 442,309ZM341,298 342,297 345,299 343,301ZM336,296 341,300 338,305 333,302ZM394,289 393,290 395,291 396,290ZM399,282 400,291 394,296 392,293 389,295 388,292 391,289 390,286 392,284 396,285ZM400,270 401,272 398,274 397,273ZM382,269 384,271 389,271 384,275 382,273 381,274 382,276 385,274 387,276 384,280 381,278 376,278 377,272 381,271ZM427,254 429,253 430,255 428,256ZM436,250 439,259 436,261 437,265 435,266 434,264 431,268 429,266 430,261 428,258 434,258 431,253ZM430,248 431,249 428,252 427,250ZM425,248 425,251 420,256 419,254ZM398,244 396,245 397,246ZM402,236 405,239 401,243 399,251 396,253 395,248 390,248 393,246 392,238 396,237 398,241 398,239ZM426,233 428,232 429,234 427,235ZM412,230 413,232 411,234 415,237 411,237 409,241 409,237 406,232 410,232ZM423,231 424,229 426,230 424,232ZM430,227 431,229 429,230 428,229ZM414,229 412,228 410,230 406,230 404,236 392,236 390,239 391,244 388,248 389,250 393,251 395,254 399,253 402,244 406,240 409,242 417,237 414,233ZM440,224 440,238 431,245 430,244 436,239ZM428,222 429,225 424,227 423,225 426,225ZM446,204 447,209 444,218 443,212ZM417,197 418,196 419,198 418,199ZM420,194 422,198 419,201 418,199ZM449,189 450,201 447,205 446,195ZM439,182 437,186 441,189 444,185ZM406,180 408,178 411,179 409,181ZM74,178 67,179 65,181 65,185 70,183ZM89,177 87,181 90,183 91,178ZM413,176 407,177 405,181 410,182 413,179ZM454,167 455,176 452,182 452,170ZM95,166 99,165 100,167 98,168ZM382,162 382,168 379,166ZM102,161 103,162 100,166 99,163ZM436,160 435,164 438,166 440,163ZM106,162 101,160 94,165 95,171 98,172 99,170 103,170 107,165ZM75,156 79,155 81,159 79,161ZM323,155 324,154 325,156 324,157ZM457,153 457,163 450,168 448,166 454,160 455,154ZM403,153 404,159 407,159 406,155ZM79,154 82,152 86,155 86,157 83,158ZM365,151 367,150 368,152 367,153ZM324,152 325,150 329,151 327,153ZM322,147 320,155 325,158 330,152 330,149ZM204,147 206,146 207,148 205,149ZM353,144 354,146 350,148 349,147ZM207,146 209,144 211,145 210,147ZM263,135 264,134 265,136 264,137ZM260,134 262,136 260,138 258,136ZM351,129 354,132 354,136 358,134 360,137 355,142 352,141 351,144 347,146 346,141 344,142 342,138 344,136 348,137 348,130ZM264,129 266,131 263,134 262,131ZM234,127 236,130 232,132 230,129ZM372,127 373,126 374,128 373,129ZM402,125 404,127 403,130 400,128ZM232,126 233,125 234,127 233,128ZM143,127 139,130 140,132 138,134 134,134 132,137 129,136 130,134 126,133 130,130 131,126 133,126 135,130 137,125ZM458,125 456,126 454,132 455,152 452,160 443,169 435,168 440,169 441,171 434,182 432,179 421,175 424,178 420,181 421,182 427,179 430,180 433,185 424,198 421,192 419,192 416,199 420,204 418,206 411,207 407,211 408,212 415,207 419,208 422,202 429,195 438,178 445,170 449,169 451,171 450,182 446,191 442,218 438,225 435,239 433,241 428,240 427,237 430,234 429,232 432,230 430,222 427,220 422,224 422,232 426,236 427,244 416,254 412,251 409,244 408,249 404,245 404,249 410,251 414,256 389,278 387,276 389,270 385,270 384,268 376,271 376,280 383,281 379,283 370,281 365,275 364,278 359,275 363,280 361,282 369,281 374,284 381,285 378,288 360,298 358,297 352,300 347,300 343,295 334,295 331,302 337,308 331,313 327,314 326,318 331,319 331,314 334,311 335,320 324,331 318,331 317,333 320,337 326,335 326,331 333,324 336,330 341,328 340,323 336,321 336,311 343,303 358,299 359,301 355,308 356,309 363,297 389,282 389,288 384,297 384,310 385,297 387,295 395,297 401,291 401,283 399,281 393,283 393,279 406,271 415,261 419,260 423,263 423,271 419,280 418,289 413,296 410,293 406,295 407,298 411,296 412,299 397,317 402,312 406,312 405,316 400,322 400,326 407,314 408,307 415,297 416,307 411,320 418,323 422,320 426,325 425,321 428,320 421,316 421,310 416,309 418,304 417,292 424,271 425,258 427,258 429,262 428,266 430,268 436,267 440,256 438,254 438,249 434,248 441,240 444,244 444,249 446,250 448,248 448,244 444,243 442,235 450,210 451,189 456,176 455,171 459,158 459,143 457,138ZM442,124 443,127 441,128 440,126ZM431,125 433,124 434,127 433,128ZM375,125 376,124 377,126 376,127ZM133,123 134,122 136,124 134,125ZM228,122 229,121 231,123 229,124ZM235,120 236,123 234,126 232,124ZM86,122 85,121 84,123ZM391,119 393,126 387,132 386,130ZM228,119 226,122 226,131 235,132 237,120ZM246,119 249,117 251,120ZM423,117 420,121 411,122 405,119 415,119 421,116ZM126,118 128,116 136,117 134,119ZM78,120 87,116 89,120 92,119 94,121 87,127 84,125 81,126 81,123ZM313,116 311,120 315,121 316,117ZM398,114 399,119 403,118 404,122 399,124 399,127 397,128 393,121 397,120 396,116ZM406,113 407,115 405,117 404,115ZM165,113 154,121 148,120 162,112ZM407,112 408,111 409,113 408,114ZM442,110 442,121 438,125 436,122 437,116 434,114ZM311,111 306,117 300,115 308,109ZM336,106 337,108 335,110 334,108ZM152,107 154,106 155,108 154,109ZM270,103 270,109 273,110 275,114 273,116 269,115 266,119 264,116 266,113 262,110 264,108 268,110 267,105ZM148,104 149,103 151,105 149,106ZM186,103 175,110 172,109 183,102ZM391,119 394,102 402,101 406,104 420,105 427,110 412,118 410,116 411,110 408,109 404,111 402,115 400,113 396,113 395,118 392,120ZM325,102 334,102 334,110 331,111 330,106 327,109ZM154,103 157,101 158,102 157,104ZM364,100 366,101 364,104 366,105 365,107 361,104ZM245,103 246,100 249,102 247,104ZM242,101 235,101 231,105 206,102 201,103 212,105 208,110 215,105 227,107 223,112 220,110 216,112 216,114 220,116 228,108 237,102ZM151,101 153,100 154,102 152,103ZM441,100 433,106 429,106 427,104 435,102 439,99ZM306,99 307,102 302,106 305,107 306,110 304,112 299,111 300,115 297,118 293,115 294,112 291,113 288,111 290,108 293,108 291,102 294,99 300,103 303,99ZM250,100 253,99 256,102 252,104ZM136,101 137,99 139,100 137,102ZM404,99 408,98 410,100 407,102ZM131,99 133,98 134,100 132,101ZM86,97 90,100 92,99 95,104 92,106 88,102 87,104 90,106 88,109 81,102ZM197,96 190,101 188,100 194,95ZM1,96 3,95 4,97 2,98ZM254,97 257,93 262,96 259,99ZM245,93 248,95 247,98 243,96ZM134,97 137,93 138,95 141,95 137,98ZM262,95 264,92 266,94 265,96ZM120,93 119,94 121,95 122,94ZM252,91 255,92 253,97 250,96ZM406,89 408,91 408,95 404,94ZM356,90 348,96 342,96 353,89ZM268,89 269,91 267,92 266,91ZM260,89 262,91 261,93 258,91ZM279,87 280,89 278,90 277,89ZM232,88 225,91 225,94 229,99 234,95ZM211,87 212,88 209,90 208,89ZM130,93 129,96 124,95 117,99 113,97 116,95 113,91 118,91 121,86 125,88 123,92 128,91ZM380,86 381,85 386,91 384,92 381,90ZM264,88 266,85 267,87 265,89ZM384,84 386,86 385,88 382,86ZM329,87 333,84 339,86 344,92 341,96 336,95 328,91ZM422,84 427,84 429,89 427,90ZM278,84 279,83 280,85 279,86ZM216,83 217,85 213,87 212,86ZM337,83 339,82 343,86 350,86 351,88 345,91ZM190,84 191,89 196,89 196,84ZM40,82 43,86 41,88 39,87 37,90 35,85ZM285,81 278,81 276,87 278,92 284,90 286,85ZM366,81 368,79 371,80 369,82ZM288,81 291,89 298,88 298,81ZM429,79 430,78 432,81 434,80 435,83 433,85 432,83 430,84ZM168,79 169,78 171,80 169,81ZM228,78 220,84 216,82 214,83 212,80 219,80 225,77ZM436,79 433,79 430,76 427,81 424,80 421,82 422,89 429,91 431,85 432,88 435,89 437,84ZM378,72 379,73 371,80 371,76ZM318,71 321,70 328,74 325,75ZM381,69 383,67 386,68 383,70ZM268,67 269,70 266,72 265,70ZM314,67 322,67 320,69ZM368,64 371,63 375,67 373,71 368,69ZM316,65 317,63 319,64 317,66ZM304,63 305,65 303,66 302,65ZM276,63 277,67 272,70 273,75 270,76 270,68ZM411,63 413,61 417,62 414,64ZM318,62 322,60 324,64 323,65ZM266,61 269,60 271,65 268,65ZM313,60 315,59 316,61 315,62ZM421,60 424,58 426,59 424,61ZM401,58 404,61 402,64 399,62ZM215,61 216,58 219,59 216,62ZM409,57 411,60 405,64 404,61ZM326,58 329,58 341,74 354,77 360,84 357,86 345,86 340,81 337,81 335,77 333,77 322,67 326,63ZM174,58 177,57 179,59 176,60ZM321,58 323,56 326,57 324,59ZM173,57 175,61 181,61 182,59 178,56ZM405,54 408,56 406,58 403,56ZM382,55 381,62 384,63 388,58ZM265,55 266,53 269,54 267,56ZM260,55 263,53 264,54 263,56ZM317,52 320,55 318,59 316,57ZM283,52 284,54 282,55 281,54ZM246,55 248,52 249,54 247,56ZM347,51 350,53 349,56 354,57 354,60 350,61 348,65 339,60 341,54 343,53 345,55ZM244,51 245,53 243,54 242,53ZM401,50 401,54 399,52ZM223,50 224,52 221,54 220,52ZM340,52 338,58 340,63 344,63 349,66 356,59 356,57 351,54 350,50ZM330,50 332,49 334,51 332,52ZM323,47 324,46 327,50 326,51ZM244,48 245,46 248,47 246,49ZM325,45 326,44 327,46 326,47ZM219,44 220,46 217,49 216,47ZM215,41 216,44 213,47 211,45ZM223,39 225,42 222,44 220,41ZM405,35 405,39 403,37ZM221,36 223,35 224,37 222,38ZM214,35 218,34 219,38 216,39ZM400,33 401,32 403,34 401,35ZM363,35 365,34 369,38 368,33 371,31 375,38 379,36 381,40 377,43 381,49 378,50 375,48 372,51 369,48 370,43 367,43 364,40ZM308,31 312,34 313,41 315,43 318,42 319,38 314,35 314,32ZM252,29 253,28 254,30 253,31ZM369,27 370,26 372,28 370,29ZM377,22 378,21 390,32 386,34 377,33 375,31 378,30ZM357,19 358,18 360,20 358,21ZM355,17 356,19 354,22 353,18ZM357,16 358,14 362,15 360,17ZM349,14 350,13 352,15 350,16ZM251,12 252,11 253,13 252,14ZM352,11 354,10 356,13 354,14ZM451,101 450,99 439,110 432,110 432,108 440,105 447,98 448,90 444,96 438,97 434,100 418,101 411,95 408,88 402,83 402,79 400,82 394,76 394,78 401,85 398,89 398,95 394,96 388,94 387,85 384,82 379,83 378,89 372,89 368,86 376,77 388,69 407,72 422,67 431,70 433,65 437,63 431,62 424,66 424,63 429,60 433,60 433,58 424,56 417,60 414,59 403,47 404,41 408,37 402,30 396,35 377,19 374,23 371,23 369,27 361,22 363,14 358,13 354,8 347,14 351,18 350,22 339,19 330,20 327,18 329,11 323,9 320,13 327,20 319,25 331,20 338,20 346,23 346,27 352,23 364,25 368,31 363,33 362,39 372,52 382,50 380,44 382,37 385,35 392,35 400,43 401,47 399,48 399,52 395,55 399,64 391,67 384,65 376,70 374,61 371,60 366,64 367,70 370,71 371,74 363,82 361,82 355,75 344,74 336,67 328,55 330,52 335,52 336,46 333,45 331,41 325,43 323,47 320,45 326,54 322,55 316,51 312,44 310,47 303,42 309,49 315,52 315,56 311,60 315,65 314,67 300,57 290,46 292,38 288,45 279,41 264,27 266,22 271,22 274,14 268,12 262,25 256,18 256,15 260,12 260,9 255,8 255,0 254,7 249,13 244,7 241,6 230,10 238,10 241,14 245,12 250,14 258,23 256,24 251,22 251,24 247,27 249,30 253,32 259,26 264,28 271,37 275,38 289,48 295,55 287,55 285,57 285,52 280,48 277,51 268,45 258,44 244,37 237,29 226,28 224,20 223,26 218,25 214,27 220,26 226,30 234,31 227,36 224,33 213,34 214,40 211,42 210,46 219,51 215,53 216,56 213,59 215,63 224,59 222,55 225,51 220,47 225,43 225,39 235,32 253,44 264,46 268,49 259,55 250,57 252,47 244,44 244,49 241,54 248,58 243,60 230,73 219,78 208,77 206,73 210,70 209,66 206,67 202,62 212,51 211,50 193,68 199,70 205,66 205,71 202,71 205,75 204,77 193,79 190,67 188,65 186,70 183,68 184,71 190,74 190,79 188,81 174,83 173,81 175,75 168,76 165,84 158,79 152,79 159,81 162,85 174,85 205,79 209,80 212,84 185,100 178,101 179,102 172,108 164,110 151,118 148,118 145,114 152,109 156,109 160,101 153,98 146,104 145,112 140,116 135,114 127,114 126,109 129,102 139,103 143,95 138,91 132,93 124,85 120,85 111,91 113,95 112,98 114,100 119,100 124,97 130,98 126,105 124,104 125,100 122,101 124,107 123,114 91,110 90,108 94,107 96,103 94,102 93,98 85,96 80,101 83,106 82,108 76,101 76,90 73,90 72,85 72,92 69,93 74,97 76,104 80,108 75,109 50,98 46,94 46,87 41,81 34,83 33,91 27,91 21,88 18,89 20,94 25,91 29,93 23,98 9,98 3,93 0,96 0,99 4,102 9,99 18,99 19,100 16,106 21,108 24,104 22,101 31,93 41,93 53,101 51,104 44,106 58,103 87,114 71,120 62,128 68,126 74,120 80,127 88,128 95,122 95,120 89,116 91,114 97,114 106,118 119,118 124,121 124,125 119,130 100,139 94,140 93,135 88,134 87,137 91,140 89,142 66,142 73,142 76,145 74,147 64,148 62,151 65,149 75,148 83,143 93,143 87,149 81,150 73,155 76,161 81,163 80,170 83,166 85,167 83,160 88,157 85,152 98,141 118,132 128,124 130,125 125,134 129,138 133,138 136,135 141,134 145,123 153,124 152,128 148,131 152,134 155,131 153,128 161,119 174,112 184,109 197,97 210,92 215,87 220,86 231,78 246,62 267,57 272,52 276,57 276,61 272,62 270,59 265,60 265,74 268,74 270,77 273,76 274,71 278,68 277,62 279,60 283,60 285,57 293,60 300,59 303,63 297,63 297,71 305,71 305,67 307,65 318,73 328,76 332,82 323,83 322,85 325,88 322,91 316,91 316,85 310,85 309,88 311,91 306,93 326,91 329,94 333,94 342,99 338,103 339,105 337,107 334,100 325,100 324,108 329,112 325,114 314,109 309,109 306,106 308,102 307,98 299,100 297,98 293,99 290,96 276,95 291,99 279,102 267,98 266,96 271,92 271,89 268,87 267,83 263,84 261,88 258,88 256,92 254,90 251,90 248,93 244,92 242,97 245,105 255,105 258,100 262,99 267,101 266,105 261,109 263,114 252,123 251,122 255,115 249,112 244,120 252,123 247,126 241,121 238,126 240,130 227,142 223,142 214,147 214,139 209,139 207,144 202,139 197,145 201,148 199,151 193,151 186,154 195,154 194,163 186,174 194,166 198,152 213,150 222,144 229,143 234,139 235,142 232,147 235,144 239,134 245,128 252,125 259,133 257,137 262,138 266,145 264,139 266,137 265,134 268,132 272,136 273,135 266,128 261,129 261,132 259,133 255,126 262,117 266,120 270,117 275,117 277,114 276,110 273,108 275,105 288,102 290,106 287,109 287,112 294,118 300,117 300,124 306,124 307,117 312,113 330,115 331,125 328,128 325,128 328,129 333,124 333,114 349,97 355,93 360,93 359,103 353,109 349,110 352,112 348,116 360,104 361,108 367,107 366,99 361,98 362,89 365,86 371,90 381,93 392,101 390,115 379,126 377,123 371,126 371,131 377,133 379,131 378,128 387,119 389,120 382,134 382,139 357,147 354,144 360,140 360,133 356,133 352,128 348,128 347,133 341,136 341,142 349,148 339,153 329,155 332,156 322,163 339,153 349,150 350,151 346,158 356,148 369,146 379,141 379,147 374,153 372,148 364,151 368,162 379,150 382,160 378,167 383,170 387,164 383,158 388,158 390,151 382,151 380,148 385,132 387,135 394,127 403,132 412,126 413,122 422,122 428,112 431,112 432,115 429,118 431,128 428,133 429,136 426,140 428,139 430,141 430,145 429,133 433,129 437,129 439,127 440,133 443,133 447,139 446,145 442,152 445,149 447,151 448,150 448,138 446,136 448,133 446,129 448,125 443,123 443,115 445,107Z"/></svg>';
const emeraldWreathSvg = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 480 166"><path fill="#08795F" fill-rule="evenodd" d="M169,122 180,114 194,115 180,123ZM284,115 288,113 295,113 309,122 298,123ZM316,104 332,105 348,117 339,118ZM162,104 145,116 136,119 130,117 145,105ZM358,99 362,98 375,101 391,113 386,114ZM117,99 101,113 91,116 88,113 103,101ZM62,94 75,86 90,87 81,94ZM386,87 390,85 399,85 416,94 412,96 404,96ZM191,82 201,91 201,102 193,94 190,85ZM288,81 287,91 276,103 275,94ZM458,74 441,78 431,73 451,70ZM150,70 162,81 162,91 158,84 155,84 149,72ZM20,74 27,70 47,73 38,78ZM355,69 356,71 354,75 349,79 348,78ZM330,68 331,71 329,77 316,91 313,87 316,81ZM355,68 356,67 357,69 356,70ZM122,67 132,77 131,81 121,71ZM384,56 385,61 375,77 374,69ZM94,56 104,68 103,77 92,60ZM70,47 78,57 80,66 79,69 69,55ZM409,46 409,55 400,68 399,60ZM40,16 51,34 49,51 38,29ZM439,15 439,31 429,51 427,46 427,35ZM469,12 471,14 472,21 467,32 452,43 451,42 456,28ZM7,9 22,28 26,40 25,43 10,30 6,13ZM0,1 3,22 12,40 56,67 27,67 8,73 7,78 35,81 64,70 82,79 53,93 53,99 86,96 99,85 122,91 94,102 78,115 79,119 107,114 125,100 129,92 148,97 153,100 137,105 124,118 125,124 155,114 167,104 168,100 192,108 171,114 160,128 188,123 200,112 204,111 235,128 220,144 214,162 221,148 239,130 255,146 262,163 265,164 263,151 243,128 274,111 290,123 319,127 318,123 305,114 286,107 311,100 317,111 353,124 348,109 322,99 324,97 349,92 368,112 398,119 399,116 381,100 356,91 380,85 391,95 400,98 424,99 425,96 408,84 392,80 414,70 442,81 472,76 450,67 422,67 458,45 470,33 478,0 469,5 456,22 446,47 434,56 432,55 442,32 444,11 439,10 431,18 425,30 422,62 416,67 406,70 403,69 413,53 412,38 399,52 391,77 379,78 386,70 390,52 389,49 386,49 373,64 368,84 348,87 362,69 365,59 364,57 347,70 339,91 322,94 321,92 336,70 336,62 333,62 315,75 308,98 284,104 283,103 295,80 295,76 292,75 275,88 270,110 240,125 237,125 209,111 206,106 205,91 187,76 183,77 185,86 197,102 193,103 170,98 166,81 146,62 142,62 142,70 157,92 156,94 140,91 135,75 115,57 111,57 123,78 129,85 125,88 110,84 107,68 94,49 89,49 88,55 101,78 98,79 87,77 80,55 67,38 63,44 64,50 75,69 71,70 62,67 55,61 53,31 43,13 35,10 35,28 45,50 45,55 30,43 22,20 3,0Z"/></svg>';
const sakuraBranchImage = `data:image/svg+xml;charset=UTF-8,${encodeURIComponent(sakuraBranchSvg)}`;
const emeraldWreathImage = `data:image/svg+xml;charset=UTF-8,${encodeURIComponent(emeraldWreathSvg)}`;

const isManyakPost = (post: Post, currentProfile: Profile | null) => {
  const author = (post.author ?? '').trim().replace(/^@/, '').toLowerCase();
  const authorMatches = author === 'manyak_05';
  const ownAccountMatches = Boolean(
    currentProfile &&
    (currentProfile.username ?? '').replace(/^@/, '').toLowerCase() === 'manyak_05' &&
    post.userId === currentProfile.id
  );

  return authorMatches || ownAccountMatches;
};

const isBlockedStatus = (status?: string | null) => {
  const value = (status ?? '').toLowerCase();

  return ['blocked', 'banned', 'suspended'].includes(value);
};

const memberDisplayName = (member: Profile) => {
  return member.display_name?.trim() ||
    [member.first_name, member.last_name]
      .filter(Boolean)
      .join(' ') ||
    (member.username ? `@${member.username}` : '') ||
    'Участник';
};

// Особое оформление для выбранного участника сообщества
const isMoonMemberName = (name?: string | null) => {
  return (name ?? '')
    .trim()
    .replace(/\s+/g, ' ')
    .toLowerCase() === 'gusainieva patimat';
};

const renderMemberName = (name: string) => {
  const safeName = name?.trim() || 'Участник';

  if (!isMoonMemberName(safeName)) {
    return (
      <span className="member-name">
        <span className="member-name-text">{safeName}</span>
      </span>
    );
  }

  return (
    <span className="member-name member-name-special">
      <span className="member-name-text">{safeName}</span>
      <span className="member-name-crescent" aria-hidden="true">☾</span>
      <span className="member-name-arabic" lang="ar" dir="rtl">القمر</span>
    </span>
  );
};

export default function App() {
  const [tab, setTab] = useState<Tab>('Лента');
  const [theme, setTheme] = useState<'light' | 'dark'>(() => {
    try {
      return window.localStorage.getItem('tusbihun-theme') === 'dark'
        ? 'dark'
        : 'light';
    } catch {
      return 'light';
    }
  });
  const [posts, setPosts] = useState<Post[]>([]);
  const [cat, setCat] = useState('Все');
  const [query, setQuery] = useState('');
  const [draft, setDraft] = useState('');
  const [telegramName, setTelegramName] = useState('');

  const [profile, setProfile] = useState<Profile | null>(null);
  const [profileError, setProfileError] = useState('');
  const [profileLoading, setProfileLoading] = useState(true);

  const [isEditing, setIsEditing] = useState(false);
  const [editDisplayName, setEditDisplayName] = useState('');
  const [editBio, setEditBio] = useState('');
  const [profileSaving, setProfileSaving] = useState(false);
  const [profileSaveError, setProfileSaveError] = useState('');
  const [profileSaveSuccess, setProfileSaveSuccess] = useState('');

  const [avatarFile, setAvatarFile] = useState<File | null>(null);
  const [avatarPreview, setAvatarPreview] = useState<string | null>(null);
  const [avatarSaving, setAvatarSaving] = useState(false);
  const [avatarError, setAvatarError] = useState('');
  const [avatarSuccess, setAvatarSuccess] = useState('');

  const [feedLoading, setFeedLoading] = useState(true);
  const [feedError, setFeedError] = useState('');

  const [likeError, setLikeError] = useState('');
  const [likingPosts, setLikingPosts] = useState<string[]>([]);

  // Избранное
  const [bookmarkError, setBookmarkError] = useState('');
  const [bookmarkingPosts, setBookmarkingPosts] = useState<string[]>([]);

  // Комментарии
  const [commentsByPost, setCommentsByPost] = useState<
    Record<string, PostComment[]>
  >({});
  const [commentDrafts, setCommentDrafts] = useState<
    Record<string, string>
  >({});
  const [openCommentsPost, setOpenCommentsPost] = useState<string | null>(null);
  const [commentError, setCommentError] = useState('');
  const [sendingComments, setSendingComments] = useState<string[]>([]);

  // Редактирование и удаление публикаций
  const [editingPostId, setEditingPostId] = useState<string | null>(null);
  const [editingPostText, setEditingPostText] = useState('');
  const [savingPostId, setSavingPostId] = useState<string | null>(null);
  const [confirmDeletePostId, setConfirmDeletePostId] = useState<string | null>(null);
  const [deletingPostId, setDeletingPostId] = useState<string | null>(null);
  const [postActionError, setPostActionError] = useState('');
  const [postActionSuccess, setPostActionSuccess] = useState('');

  // Панель администратора
  const [adminMembers, setAdminMembers] = useState<AdminMember[]>([]);
  const [adminMembersLoading, setAdminMembersLoading] = useState(false);
  const [adminError, setAdminError] = useState('');
  const [adminMessage, setAdminMessage] = useState('');
  const [memberSearch, setMemberSearch] = useState('');
  const [memberAction, setMemberAction] = useState<MemberAction | null>(null);
  const [memberActionId, setMemberActionId] = useState<string | null>(null);

  const [confirmAdminPostId, setConfirmAdminPostId] = useState<string | null>(null);
  const [adminDeletingPostId, setAdminDeletingPostId] = useState<string | null>(null);

  const [draftImage, setDraftImage] = useState<File | null>(null);
  const [photo, setPhoto] = useState<string | undefined>();
  const [publishing, setPublishing] = useState(false);
  const [publishError, setPublishError] = useState('');
  const [publishSuccess, setPublishSuccess] = useState('');


  useEffect(() => {
    try {
      window.localStorage.setItem('tusbihun-theme', theme);
    } catch {
      // Если хранилище недоступно, тема всё равно действует до закрытия приложения.
    }
  }, [theme]);

  // Настраиваем viewport для Telegram WebView и мобильных экранов.
  // Масштабирование пользователем не запрещаем; автоувеличение полей предотвращается размером шрифта 16px.
  useEffect(() => {
    const viewport = document.querySelector<HTMLMetaElement>('meta[name="viewport"]');
    if (!viewport) return;

    const previousContent = viewport.content;
    if (!previousContent.includes('viewport-fit=cover')) {
      viewport.content = `${previousContent}, viewport-fit=cover`;
    }

    return () => {
      viewport.content = previousContent;
    };
  }, []);

  const isAdmin = Boolean(
    profile && adminRoles.includes(profile.role)
  );

  // Показываем заставку до завершения первоначальной загрузки
  const isAppLoading = profileLoading || feedLoading;

  // Освобождаем временный адрес предпросмотра аватара
  useEffect(() => {
    if (!avatarPreview) return;

    return () => URL.revokeObjectURL(avatarPreview);
  }, [avatarPreview]);

  // Освобождаем временный адрес фотографии публикации
  useEffect(() => {
    if (!photo) return;

    return () => URL.revokeObjectURL(photo);
  }, [photo]);

  // Загружаем профиль, публикации, лайки, комментарии и избранное
  useEffect(() => {
    let cancelled = false;

    const loadData = async () => {
      setProfileLoading(true);
      setFeedLoading(true);
      setProfileError('');
      setFeedError('');
      setLikeError('');
      setCommentError('');
      setBookmarkError('');

      try {
        const telegram = window.Telegram?.WebApp;
        const client = supabase;

        if (!client) {
          throw new Error('Supabase не подключён.');
        }

        const telegramUser = telegram?.initDataUnsafe?.user;

        if (telegramUser) {
          const displayName = telegramUser.username
            ? `@${telegramUser.username}`
            : [telegramUser.first_name, telegramUser.last_name]
                .filter(Boolean)
                .join(' ');

          if (displayName && !cancelled) {
            setTelegramName(displayName);
          }
        }

        if (!telegram?.initData) {
          throw new Error(
            'Открой приложение через кнопку бота в Telegram.'
          );
        }

        await verifyTelegramUser();

        if (cancelled) return;

        const { data: authData, error: authError } =
          await client.auth.getUser();

        if (authError || !authData.user) {
          throw new Error(
            authError?.message || 'Пользователь Supabase не найден.'
          );
        }

        const userId = authData.user.id;

        // Загружаем профиль
        const { data: profileData, error: profileQueryError } =
          await client
            .from('profiles')
            .select(
              'id, username, first_name, last_name, avatar_url, role, status, display_name, bio'
            )
            .eq('id', userId)
            .maybeSingle();

        if (cancelled) return;

        if (profileQueryError) {
          throw new Error(
            `Ошибка профиля: ${profileQueryError.message}`
          );
        }

        if (!profileData) {
          throw new Error('Профиль не найден.');
        }

        const currentProfile = profileData as Profile;
        setProfile(currentProfile);

        const displayName =
          currentProfile.display_name ||
          (currentProfile.username
            ? `@${currentProfile.username}`
            : [
                currentProfile.first_name,
                currentProfile.last_name
              ].filter(Boolean).join(' '));

        if (displayName) {
          setTelegramName(displayName);
        }

        setProfileLoading(false);

        // Загружаем публикации
        const { data: postsData, error: postsQueryError } =
          await client
            .from('posts')
            .select(
              'id, user_id, content, category, image_url, author_name, author_avatar_url, created_at'
            )
            .order('created_at', { ascending: false });

        if (cancelled) return;

        if (postsQueryError) {
          throw new Error(
            `Ошибка загрузки ленты: ${postsQueryError.message}`
          );
        }

        // Загружаем лайки
        const { data: likesData, error: likesQueryError } =
          await client
            .from('post_likes')
            .select('post_id, user_id');

        if (cancelled) return;

        if (likesQueryError) {
          throw new Error(
            `Ошибка загрузки лайков: ${likesQueryError.message}`
          );
        }

        const likeCounts = new Map<string, number>();
        const likedPostIds = new Set<string>();

        for (const likeItem of likesData ?? []) {
          const postId = String(likeItem.post_id);

          likeCounts.set(
            postId,
            (likeCounts.get(postId) ?? 0) + 1
          );

          if (likeItem.user_id === userId) {
            likedPostIds.add(postId);
          }
        }

        // Загружаем комментарии
        const { data: commentsData, error: commentsQueryError } =
          await client
            .from('post_comments')
            .select(
              'id, post_id, user_id, content, author_name, author_avatar_url, created_at'
            )
            .order('created_at', { ascending: true });

        if (cancelled) return;

        if (commentsQueryError) {
          throw new Error(
            `Ошибка загрузки комментариев: ${commentsQueryError.message}`
          );
        }

        const groupedComments: Record<string, PostComment[]> = {};

        for (const item of commentsData ?? []) {
          const postId = String(item.post_id);

          const comment: PostComment = {
            id: String(item.id),
            postId,
            userId: item.user_id,
            content: item.content,
            author: item.author_name || 'Участник',
            authorAvatar: item.author_avatar_url ?? null,
            createdAt: item.created_at
          };

          if (!groupedComments[postId]) {
            groupedComments[postId] = [];
          }

          groupedComments[postId].push(comment);
        }

        setCommentsByPost(groupedComments);

        // Загружаем избранное
        const { data: bookmarksData, error: bookmarksQueryError } =
          await client
            .from('post_bookmarks')
            .select('post_id')
            .eq('user_id', userId);

        if (cancelled) return;

        if (bookmarksQueryError) {
          throw new Error(
            `Ошибка загрузки избранного: ${bookmarksQueryError.message}`
          );
        }

        const bookmarkedPostIds = new Set<string>(
          (bookmarksData ?? []).map(
            (item: any) => String(item.post_id)
          )
        );

        // Собираем публикации
        const loadedPosts: Post[] = (postsData ?? []).map(
          (item: any) => ({
            id: String(item.id),
            userId: item.user_id,
            text: item.content,
            author: item.author_name || 'Участник',
            authorAvatar: item.author_avatar_url ?? null,
            category: item.category || 'Мысли',
            likes: likeCounts.get(String(item.id)) ?? 0,
            comments: groupedComments[String(item.id)]?.length ?? 0,
            liked: likedPostIds.has(String(item.id)),
            bookmarked: bookmarkedPostIds.has(String(item.id)),
            image: item.image_url ?? undefined
          })
        );

        setPosts(loadedPosts);

        console.log('ДАННЫЕ УСПЕШНО ЗАГРУЖЕНЫ');

      } catch (error) {
        const message = error instanceof Error
          ? error.message
          : String(error);

        if (!cancelled) {
          setProfileError(message);
          setFeedError(message);
        }

        console.error('ОШИБКА ЗАГРУЗКИ:', error);

      } finally {
        if (!cancelled) {
          setProfileLoading(false);
          setFeedLoading(false);
        }
      }
    };

    void loadData();

    return () => {
      cancelled = true;
    };
  }, []);

  // Обновление списка участников
  const refreshAdminMembers = useCallback(async () => {
    const client = supabase;

    if (!client || !profile || !isAdmin) {
      setAdminError('Недостаточно прав для просмотра участников.');
      return;
    }

    setAdminMembersLoading(true);
    setAdminError('');

    try {
      const { data: authData, error: authError } =
        await client.auth.getUser();

      if (authError || !authData.user) {
        throw new Error('Не удалось подтвердить администратора.');
      }

      if (authData.user.id !== profile.id) {
        throw new Error('Несовпадение пользователя.');
      }

      const { data, error } = await client
        .from('profiles')
        .select(
          'id, username, first_name, last_name, avatar_url, role, status, display_name, bio'
        );

      if (error) {
        throw new Error(error.message);
      }

      const members = (data ?? []) as AdminMember[];

      members.sort((a, b) =>
        memberDisplayName(a).localeCompare(
          memberDisplayName(b),
          'ru'
        )
      );

      setAdminMembers(members);

    } catch (error) {
      const message = error instanceof Error
        ? error.message
        : String(error);

      setAdminError(message);
      console.error('ОШИБКА ЗАГРУЗКИ УЧАСТНИКОВ:', error);

    } finally {
      setAdminMembersLoading(false);
    }
  }, [profile, isAdmin]);

  // Загружаем участников, когда открыта панель администратора
  useEffect(() => {
    if (tab === 'Админ' && isAdmin) {
      void refreshAdminMembers();
    }
  }, [tab, isAdmin, refreshAdminMembers]);

  // Начало редактирования профиля
  const startEditing = () => {
    if (!profile) return;

    const currentName =
      profile.display_name ||
      [profile.first_name, profile.last_name]
        .filter(Boolean)
        .join(' ');

    setEditDisplayName(currentName);
    setEditBio(profile.bio ?? '');
    setProfileSaveError('');
    setProfileSaveSuccess('');
    setIsEditing(true);
  };

  // Сохранение имени и описания профиля
  const saveProfile = async () => {
    const client = supabase;

    if (!client || !profile) {
      setProfileSaveError('Не удалось подключиться к профилю.');
      return;
    }

    if (!editDisplayName.trim()) {
      setProfileSaveError('Укажи отображаемое имя.');
      return;
    }

    setProfileSaving(true);
    setProfileSaveError('');
    setProfileSaveSuccess('');

    try {
      const { data: authData, error: authError } =
        await client.auth.getUser();

      if (authError || !authData.user) {
        throw new Error('Не удалось подтвердить пользователя.');
      }

      if (authData.user.id !== profile.id) {
        throw new Error('Несовпадение пользователя.');
      }

      const { data, error } = await client
        .from('profiles')
        .update({
          display_name: editDisplayName.trim(),
          bio: editBio.trim() || null
        })
        .eq('id', profile.id)
        .select(
          'id, username, first_name, last_name, avatar_url, role, status, display_name, bio'
        )
        .single();

      if (error) {
        throw new Error(error.message);
      }

      setProfile(data as Profile);
      setTelegramName(editDisplayName.trim());
      setIsEditing(false);
      setProfileSaveSuccess('Изменения успешно сохранены!');

    } catch (error) {
      const message = error instanceof Error
        ? error.message
        : String(error);

      setProfileSaveError(message);
      console.error('ОШИБКА СОХРАНЕНИЯ ПРОФИЛЯ:', error);

    } finally {
      setProfileSaving(false);
    }
  };

  // Выбор аватара профиля
  const chooseAvatar = (file?: File) => {
    if (!file) return;

    setAvatarError('');
    setAvatarSuccess('');

    if (!allowedImageTypes.includes(file.type)) {
      setAvatarError('Выбери JPG, PNG или WebP.');
      return;
    }

    if (file.size > 5 * 1024 * 1024) {
      setAvatarError('Размер аватара не должен превышать 5 МБ.');
      return;
    }

    setAvatarFile(file);
    setAvatarPreview(URL.createObjectURL(file));
  };

  // Загрузка аватара
  const saveAvatar = async () => {
    const client = supabase;

    if (!client || !profile || !avatarFile) {
      setAvatarError('Сначала выбери фотографию.');
      return;
    }

    setAvatarSaving(true);
    setAvatarError('');
    setAvatarSuccess('');

    try {
      const { data: authData, error: authError } =
        await client.auth.getUser();

      if (authError || !authData.user) {
        throw new Error('Не удалось подтвердить пользователя.');
      }

      if (authData.user.id !== profile.id) {
        throw new Error('Нельзя изменить чужой профиль.');
      }

      const extension = {
        'image/jpeg': 'jpg',
        'image/png': 'png',
        'image/webp': 'webp'
      }[avatarFile.type];

      if (!extension) {
        throw new Error('Неподдерживаемый формат.');
      }

      const filePath =
        `${profile.id}/avatar-${crypto.randomUUID()}.${extension}`;

      const { error: uploadError } = await client.storage
        .from('avatars')
        .upload(filePath, avatarFile, {
          contentType: avatarFile.type,
          cacheControl: '3600',
          upsert: false
        });

      if (uploadError) {
        throw new Error(uploadError.message);
      }

      const { data: urlData } = client.storage
        .from('avatars')
        .getPublicUrl(filePath);

      const { data, error } = await client
        .from('profiles')
        .update({
          avatar_url: urlData.publicUrl
        })
        .eq('id', profile.id)
        .select(
          'id, username, first_name, last_name, avatar_url, role, status, display_name, bio'
        )
        .single();

      if (error) {
        throw new Error(error.message);
      }

      setProfile(data as Profile);
      setAvatarFile(null);
      setAvatarPreview(null);
      setAvatarSuccess('Фотография успешно сохранена!');

    } catch (error) {
      const message = error instanceof Error
        ? error.message
        : String(error);

      setAvatarError(message);
      console.error('ОШИБКА АВАТАРА:', error);

    } finally {
      setAvatarSaving(false);
    }
  };

  const cancelAvatar = () => {
    setAvatarFile(null);
    setAvatarPreview(null);
    setAvatarError('');
    setAvatarSuccess('');
  };

  // Выбор фотографии публикации
  const choosePhoto = (file?: File) => {
    if (!file) return;

    setPublishError('');
    setPublishSuccess('');

    if (!allowedImageTypes.includes(file.type)) {
      setPublishError('Выбери фотографию JPG, PNG или WebP.');
      return;
    }

    if (file.size > 10 * 1024 * 1024) {
      setPublishError('Размер фотографии не должен превышать 10 МБ.');
      return;
    }

    setDraftImage(file);
    setPhoto(URL.createObjectURL(file));
  };

  // Удаление выбранной фотографии из формы публикации
  const removeDraftPhoto = () => {
    setDraftImage(null);
    setPhoto(undefined);
  };

  // Создание публикации
  const publish = async () => {
    const client = supabase;

    if (!client) {
      setPublishError('Supabase не подключён.');
      return;
    }

    if (!draft.trim()) {
      setPublishError('Напиши текст публикации.');
      return;
    }

    setPublishing(true);
    setPublishError('');
    setPublishSuccess('');

    let uploadedPath: string | null = null;

    try {
      const { data: authData, error: authError } =
        await client.auth.getUser();

      if (authError || !authData.user) {
        throw new Error('Сначала войди через Telegram.');
      }

      if (!profile || profile.id !== authData.user.id) {
        throw new Error('Не удалось загрузить твой профиль.');
      }

      const authorName =
        profile.display_name?.trim() ||
        [profile.first_name, profile.last_name]
          .filter(Boolean)
          .join(' ') ||
        (profile.username ? `@${profile.username}` : '') ||
        telegramName ||
        'Участник';

      const authorAvatar = profile.avatar_url ?? null;

      let imageUrl: string | null = null;

      if (draftImage) {
        const extensions: Record<string, string> = {
          'image/jpeg': 'jpg',
          'image/png': 'png',
          'image/webp': 'webp'
        };

        const extension = extensions[draftImage.type];

        if (!extension) {
          throw new Error('Неподдерживаемый формат фотографии.');
        }

        if (draftImage.size > 10 * 1024 * 1024) {
          throw new Error('Фотография больше 10 МБ.');
        }

        const filePath =
          `${profile.id}/${crypto.randomUUID()}.${extension}`;

        const { error: uploadError } = await client.storage
          .from('post-images')
          .upload(filePath, draftImage, {
            contentType: draftImage.type,
            cacheControl: '3600',
            upsert: false
          });

        if (uploadError) {
          throw new Error(
            `Ошибка загрузки фотографии: ${uploadError.message}`
          );
        }

        uploadedPath = filePath;

        const { data: urlData } = client.storage
          .from('post-images')
          .getPublicUrl(filePath);

        imageUrl = urlData.publicUrl;
      }

      const { data, error } = await client
        .from('posts')
        .insert({
          user_id: profile.id,
          content: draft.trim(),
          category: 'Мысли',
          image_url: imageUrl,
          author_name: authorName,
          author_avatar_url: authorAvatar
        })
        .select(
          'id, user_id, content, category, image_url, author_name, author_avatar_url, created_at'
        )
        .single();

      if (error) {
        throw new Error(
          `Не удалось сохранить публикацию: ${error.message}`
        );
      }

      const newPost: Post = {
        id: String(data.id),
        userId: data.user_id,
        text: data.content,
        author: data.author_name || authorName,
        authorAvatar: data.author_avatar_url ?? null,
        category: data.category || 'Мысли',
        likes: 0,
        comments: 0,
        liked: false,
        bookmarked: false,
        image: data.image_url ?? undefined
      };

      setPosts(current => [newPost, ...current]);

      uploadedPath = null;

      setDraft('');
      setDraftImage(null);
      setPhoto(undefined);
      setPublishError('');
      setPublishSuccess('Публикация успешно сохранена!');
      setTab('Лента');

    } catch (error) {
      const message = error instanceof Error
        ? error.message
        : String(error);

      setPublishError(message);
      console.error('ОШИБКА ПУБЛИКАЦИИ:', error);

      if (uploadedPath && client) {
        const { error: cleanupError } = await client.storage
          .from('post-images')
          .remove([uploadedPath]);

        if (cleanupError) {
          console.error(
            'ОШИБКА УДАЛЕНИЯ ВРЕМЕННОГО ФАЙЛА:',
            cleanupError
          );
        }
      }

    } finally {
      setPublishing(false);
    }
  };

  // Сохранение лайка
  const like = async (id: string) => {
    const client = supabase;

    if (!client || !profile) {
      setLikeError('Не удалось определить пользователя. Перезагрузи приложение.');
      return;
    }

    const post = posts.find(item => item.id === id);

    if (!post || likingPosts.includes(id)) {
      return;
    }

    setLikingPosts(current => [...current, id]);
    setLikeError('');

    try {
      if (post.liked) {
        const { error } = await client
          .from('post_likes')
          .delete()
          .eq('post_id', id)
          .eq('user_id', profile.id);

        if (error) {
          throw new Error(error.message);
        }

        setPosts(current =>
          current.map(item =>
            item.id === id
              ? {
                  ...item,
                  liked: false,
                  likes: Math.max(0, item.likes - 1)
                }
              : item
          )
        );
      } else {
        const { error } = await client
          .from('post_likes')
          .insert({
            post_id: id,
            user_id: profile.id
          });

        if (error) {
          throw new Error(error.message);
        }

        setPosts(current =>
          current.map(item =>
            item.id === id
              ? {
                  ...item,
                  liked: true,
                  likes: item.likes + 1
                }
              : item
          )
        );
      }
    } catch (error) {
      const message = error instanceof Error
        ? error.message
        : String(error);

      setLikeError(`Не удалось сохранить лайк: ${message}`);
      console.error('ОШИБКА ЛАЙКА:', error);
    } finally {
      setLikingPosts(current =>
        current.filter(postId => postId !== id)
      );
    }
  };

  // Добавление или удаление публикации из избранного
  const toggleBookmark = async (id: string) => {
    const client = supabase;

    if (!client || !profile) {
      setBookmarkError(
        'Не удалось определить пользователя. Перезагрузи приложение.'
      );
      return;
    }

    const post = posts.find(item => item.id === id);

    if (!post || bookmarkingPosts.includes(id)) {
      return;
    }

    setBookmarkingPosts(current => [...current, id]);
    setBookmarkError('');

    try {
      if (post.bookmarked) {
        const { error } = await client
          .from('post_bookmarks')
          .delete()
          .eq('post_id', id)
          .eq('user_id', profile.id);

        if (error) {
          throw new Error(error.message);
        }

        setPosts(current =>
          current.map(item =>
            item.id === id
              ? {
                  ...item,
                  bookmarked: false
                }
              : item
          )
        );

      } else {
        const { error } = await client
          .from('post_bookmarks')
          .insert({
            post_id: id,
            user_id: profile.id
          });

        if (error) {
          throw new Error(error.message);
        }

        setPosts(current =>
          current.map(item =>
            item.id === id
              ? {
                  ...item,
                  bookmarked: true
                }
              : item
          )
        );
      }
    } catch (error) {
      const message = error instanceof Error
        ? error.message
        : String(error);

      setBookmarkError(
        `Не удалось изменить избранное: ${message}`
      );

      console.error('ОШИБКА ИЗБРАННОГО:', error);

    } finally {
      setBookmarkingPosts(current =>
        current.filter(postId => postId !== id)
      );
    }
  };

  // Начало редактирования собственной публикации
  const startEditingPost = (post: Post) => {
    if (!profile || post.userId !== profile.id) {
      setPostActionError('Можно редактировать только свои публикации.');
      return;
    }

    setEditingPostId(post.id);
    setEditingPostText(post.text);
    setConfirmDeletePostId(null);
    setPostActionError('');
    setPostActionSuccess('');
  };

  // Отмена редактирования публикации
  const cancelEditingPost = () => {
    setEditingPostId(null);
    setEditingPostText('');
    setSavingPostId(null);
    setPostActionError('');
  };

  // Сохранение нового текста публикации
  const savePostEdit = async (postId: string) => {
    const client = supabase;
    const newText = editingPostText.trim();
    const post = posts.find(item => item.id === postId);

    if (!client || !profile || !post) {
      setPostActionError('Не удалось найти публикацию или профиль.');
      return;
    }

    if (post.userId !== profile.id) {
      setPostActionError('Нельзя редактировать чужую публикацию.');
      return;
    }

    if (!newText) {
      setPostActionError('Текст публикации не может быть пустым.');
      return;
    }

    if (newText.length > 5000) {
      setPostActionError('Текст не должен превышать 5000 символов.');
      return;
    }

    setSavingPostId(postId);
    setPostActionError('');
    setPostActionSuccess('');

    try {
      const { data: authData, error: authError } =
        await client.auth.getUser();

      if (authError || !authData.user) {
        throw new Error('Не удалось подтвердить пользователя.');
      }

      if (authData.user.id !== profile.id) {
        throw new Error('Несовпадение пользователя.');
      }

      const { data, error } = await client
        .from('posts')
        .update({
          content: newText
        })
        .eq('id', postId)
        .eq('user_id', profile.id)
        .select('id, content')
        .maybeSingle();

      if (error) {
        throw new Error(error.message);
      }

      if (!data) {
        throw new Error(
          'Публикация не найдена или у тебя нет прав на её изменение.'
        );
      }

      setPosts(current =>
        current.map(item =>
          item.id === postId
            ? {
                ...item,
                text: data.content
              }
            : item
        )
      );

      setEditingPostId(null);
      setEditingPostText('');
      setPostActionSuccess('Публикация успешно обновлена!');

    } catch (error) {
      const message = error instanceof Error
        ? error.message
        : String(error);

      setPostActionError(
        `Не удалось сохранить публикацию: ${message}`
      );

      console.error('ОШИБКА РЕДАКТИРОВАНИЯ ПУБЛИКАЦИИ:', error);

    } finally {
      setSavingPostId(null);
    }
  };

  // Получаем путь фотографии внутри Storage из публичной ссылки
  const getPostImagePath = (imageUrl?: string): string | null => {
    if (!imageUrl) return null;

    try {
      const url = new URL(imageUrl);
      const marker = '/storage/v1/object/public/post-images/';
      const markerIndex = url.pathname.indexOf(marker);

      if (markerIndex === -1) {
        return null;
      }

      const encodedPath = url.pathname.slice(
        markerIndex + marker.length
      );

      return decodeURIComponent(encodedPath) || null;
    } catch {
      return null;
    }
  };

  // Удаление собственной публикации
  const deletePost = async (postId: string) => {
    const client = supabase;
    const post = posts.find(item => item.id === postId);

    if (!client || !profile || !post) {
      setPostActionError('Не удалось найти публикацию или профиль.');
      return;
    }

    if (post.userId !== profile.id) {
      setPostActionError('Нельзя удалять чужую публикацию.');
      return;
    }

    setDeletingPostId(postId);
    setPostActionError('');
    setPostActionSuccess('');

    try {
      const { data: authData, error: authError } =
        await client.auth.getUser();

      if (authError || !authData.user) {
        throw new Error('Не удалось подтвердить пользователя.');
      }

      if (authData.user.id !== profile.id) {
        throw new Error('Несовпадение пользователя.');
      }

      const { data, error } = await client
        .from('posts')
        .delete()
        .eq('id', postId)
        .eq('user_id', profile.id)
        .select('id')
        .maybeSingle();

      if (error) {
        throw new Error(error.message);
      }

      if (!data) {
        throw new Error(
          'Публикация не найдена или у тебя нет прав на удаление.'
        );
      }

      setPosts(current =>
        current.filter(item => item.id !== postId)
      );

      setCommentsByPost(current => {
        const updated = { ...current };
        delete updated[postId];
        return updated;
      });

      setCommentDrafts(current => {
        const updated = { ...current };
        delete updated[postId];
        return updated;
      });

      if (openCommentsPost === postId) {
        setOpenCommentsPost(null);
      }

      setConfirmDeletePostId(null);

      const imagePath = getPostImagePath(post.image);

      if (imagePath && imagePath.startsWith(`${profile.id}/`)) {
        const { error: imageDeleteError } = await client.storage
          .from('post-images')
          .remove([imagePath]);

        if (imageDeleteError) {
          console.error(
            'ПУБЛИКАЦИЯ УДАЛЕНА, НО ФОТО НЕ УДАЛЕНО:',
            imageDeleteError
          );

          setPostActionSuccess(
            'Публикация удалена, но фотографию не удалось удалить из хранилища.'
          );
        } else {
          setPostActionSuccess(
            'Публикация и фотография успешно удалены!'
          );
        }
      } else {
        setPostActionSuccess('Публикация успешно удалена!');
      }

    } catch (error) {
      const message = error instanceof Error
        ? error.message
        : String(error);

      setPostActionError(
        `Не удалось удалить публикацию: ${message}`
      );

      console.error('ОШИБКА УДАЛЕНИЯ ПУБЛИКАЦИИ:', error);

    } finally {
      setDeletingPostId(null);
    }
  };

  // Отправка комментария
  const addComment = async (postId: string) => {
    const client = supabase;
    const content = (commentDrafts[postId] ?? '').trim();

    if (!client || !profile) {
      setCommentError('Не удалось определить пользователя. Перезагрузи приложение.');
      return;
    }

    if (!content) {
      setCommentError('Напиши комментарий перед отправкой.');
      return;
    }

    if (content.length > 2000) {
      setCommentError('Комментарий не должен быть длиннее 2000 символов.');
      return;
    }

    if (sendingComments.includes(postId)) {
      return;
    }

    setSendingComments(current => [...current, postId]);
    setCommentError('');

    try {
      const { data: authData, error: authError } =
        await client.auth.getUser();

      if (authError || !authData.user) {
        throw new Error('Не удалось подтвердить пользователя.');
      }

      if (authData.user.id !== profile.id) {
        throw new Error('Несовпадение пользователя. Перезагрузи приложение.');
      }

      const authorName =
        profile.display_name?.trim() ||
        [profile.first_name, profile.last_name]
          .filter(Boolean)
          .join(' ') ||
        (profile.username ? `@${profile.username}` : '') ||
        telegramName ||
        'Участник';

      const { data, error } = await client
        .from('post_comments')
        .insert({
          post_id: postId,
          user_id: profile.id,
          content,
          author_name: authorName,
          author_avatar_url: profile.avatar_url
        })
        .select(
          'id, post_id, user_id, content, author_name, author_avatar_url, created_at'
        )
        .single();

      if (error) {
        throw new Error(error.message);
      }

      const newComment: PostComment = {
        id: String(data.id),
        postId: String(data.post_id),
        userId: data.user_id,
        content: data.content,
        author: data.author_name || authorName,
        authorAvatar: data.author_avatar_url ?? null,
        createdAt: data.created_at
      };

      setCommentsByPost(current => ({
        ...current,
        [postId]: [
          ...(current[postId] ?? []),
          newComment
        ]
      }));

      setPosts(current =>
        current.map(item =>
          item.id === postId
            ? {
                ...item,
                comments: item.comments + 1
              }
            : item
        )
      );

      setCommentDrafts(current => ({
        ...current,
        [postId]: ''
      }));

      setCommentError('');

    } catch (error) {
      const message = error instanceof Error
        ? error.message
        : String(error);

      setCommentError(
        `Не удалось отправить комментарий: ${message}`
      );

      console.error('ОШИБКА КОММЕНТАРИЯ:', error);

    } finally {
      setSendingComments(current =>
        current.filter(id => id !== postId)
      );
    }
  };

  // Форматирование даты комментария
  const formatCommentDate = (date: string) => {
    const parsedDate = new Date(date);

    if (Number.isNaN(parsedDate.getTime())) {
      return '';
    }

    return new Intl.DateTimeFormat('ru-RU', {
      day: 'numeric',
      month: 'short',
      hour: '2-digit',
      minute: '2-digit'
    }).format(parsedDate);
  };

  // Блокировка или разблокировка участника
  const changeMemberStatus = async (
    userId: string,
    action: 'block' | 'unblock'
  ) => {
    const client = supabase;

    if (!client || !profile || !isAdmin) {
      setAdminError('Недостаточно прав для управления участниками.');
      return;
    }

    if (userId === profile.id) {
      setAdminError('Нельзя изменить собственный статус.');
      return;
    }

    const member = adminMembers.find(item => item.id === userId);

    if (!member) {
      setAdminError('Участник не найден.');
      return;
    }

    if (member.role === 'SUPER_ADMIN') {
      setAdminError('Нельзя изменить статус главного администратора.');
      return;
    }

    setMemberActionId(userId);
    setAdminError('');
    setAdminMessage('');
    setMemberAction(null);

    try {
      const { data: authData, error: authError } =
        await client.auth.getUser();

      if (authError || !authData.user) {
        throw new Error('Не удалось подтвердить администратора.');
      }

      if (authData.user.id !== profile.id) {
        throw new Error('Несовпадение пользователя.');
      }

      // Вызываем защищённую серверную функцию
      if (action === 'block') {
        const { error } = await client.rpc('admin_block_user', {
          target_user_id: userId
        });

        if (error) {
          throw new Error(error.message);
        }
      } else {
        const { error } = await client.rpc('admin_unblock_user', {
          target_user_id: userId
        });

        if (error) {
          throw new Error(error.message);
        }
      }

      const newStatus = action === 'block' ? 'blocked' : 'active';

      setAdminMembers(current =>
        current.map(item =>
          item.id === userId
            ? {
                ...item,
                status: newStatus
              }
            : item
        )
      );

      setAdminMessage(
        action === 'block'
          ? `Участник ${memberDisplayName(member)} заблокирован.`
          : `Участник ${memberDisplayName(member)} разблокирован.`
      );

    } catch (error) {
      const message = error instanceof Error
        ? error.message
        : String(error);

      setAdminError(
        `Не удалось изменить статус участника: ${message}`
      );

      console.error('ОШИБКА УПРАВЛЕНИЯ УЧАСТНИКОМ:', error);

    } finally {
      setMemberActionId(null);
    }
  };

  // Удаление публикации администратором
  const adminDeletePost = async (postId: string) => {
    const client = supabase;
    const post = posts.find(item => item.id === postId);

    if (!client || !profile || !isAdmin || !post) {
      setAdminError('Нет прав или публикация не найдена.');
      return;
    }

    setAdminDeletingPostId(postId);
    setAdminError('');
    setAdminMessage('');

    try {
      const { data: authData, error: authError } =
        await client.auth.getUser();

      if (authError || !authData.user) {
        throw new Error('Не удалось подтвердить администратора.');
      }

      if (authData.user.id !== profile.id) {
        throw new Error('Несовпадение пользователя.');
      }

      // RLS-политика проверяет право администратора на сервере
      const { data, error } = await client
        .from('posts')
        .delete()
        .eq('id', postId)
        .select('id')
        .maybeSingle();

      if (error) {
        throw new Error(error.message);
      }

      if (!data) {
        throw new Error(
          'Публикация не найдена или сервер не разрешил её удаление.'
        );
      }

      setPosts(current =>
        current.filter(item => item.id !== postId)
      );

      setCommentsByPost(current => {
        const updated = { ...current };
        delete updated[postId];
        return updated;
      });

      setCommentDrafts(current => {
        const updated = { ...current };
        delete updated[postId];
        return updated;
      });

      if (openCommentsPost === postId) {
        setOpenCommentsPost(null);
      }

      setConfirmAdminPostId(null);

      // Удаляем фотографию публикации из Storage
      const imagePath = getPostImagePath(post.image);

      if (imagePath) {
        const { error: imageError } = await client.storage
          .from('post-images')
          .remove([imagePath]);

        if (imageError) {
          console.error('НЕ УДАЛОСЬ УДАЛИТЬ ФОТО:', imageError);

          setAdminMessage(
            'Публикация удалена, но фотографию не удалось удалить из хранилища.'
          );
        } else {
          setAdminMessage('Публикация и фотография удалены.');
        }
      } else {
        setAdminMessage('Публикация успешно удалена.');
      }

    } catch (error) {
      const message = error instanceof Error
        ? error.message
        : String(error);

      setAdminError(`Ошибка модерации: ${message}`);
      console.error('ОШИБКА МОДЕРАЦИИ:', error);

    } finally {
      setAdminDeletingPostId(null);
    }
  };

  // Список отфильтрованных участников
  const filteredAdminMembers = adminMembers.filter(member => {
    const searchText = (
      memberDisplayName(member) +
      ' ' +
      (member.username ?? '') +
      ' ' +
      member.role
    ).toLowerCase();

    return searchText.includes(memberSearch.toLowerCase());
  });

  // Фильтрация публикаций
  const shown = posts.filter(
    p =>
      (cat === 'Все' || p.category === cat) &&
      (tab !== 'Поиск' ||
        (p.text + p.author)
          .toLowerCase()
          .includes(query.toLowerCase()))
  );

  const savedPosts = posts.filter(post => post.bookmarked);

  // Кнопки управления своими публикациями
  const renderPostOwnerActions = (post: Post) => {
    if (!profile || post.userId !== profile.id) {
      return null;
    }

    const isEditingThis = editingPostId === post.id;
    const isSavingThis = savingPostId === post.id;
    const isDeletingThis = deletingPostId === post.id;

    return (
      <div style={{
        marginTop: 12,
        paddingTop: 10,
        borderTop: '1px solid rgba(0,0,0,0.08)'
      }}>
        {!isEditingThis ? (
          <div style={{
            display: 'flex',
            gap: 8,
            flexWrap: 'wrap'
          }}>
            <button
              className="outline"
              onClick={() => startEditingPost(post)}
              disabled={isDeletingThis}
            >
              <Pencil size={15} />
              Редактировать
            </button>

            <button
              className="outline"
              onClick={() => {
                setConfirmDeletePostId(post.id);
                setPostActionError('');
                setPostActionSuccess('');
              }}
              disabled={isDeletingThis}
            >
              <Trash2 size={15} />
              Удалить
            </button>
          </div>
        ) : (
          <div style={{ display: 'grid', gap: 8 }}>
            <strong>Редактирование публикации</strong>

            <textarea
              className="edit-post-input"
              rows={5}
              maxLength={5000}
              value={editingPostText}
              onChange={e => setEditingPostText(e.target.value)}
              placeholder="Текст публикации..."
              disabled={isSavingThis}
            />

            <small className="hint">
              {editingPostText.length}/5000 символов
            </small>

            <div style={{
              display: 'flex',
              gap: 8,
              flexWrap: 'wrap'
            }}>
              <button
                className="primary"
                onClick={() => void savePostEdit(post.id)}
                disabled={isSavingThis || !editingPostText.trim()}
              >
                <Save size={15} />
                {isSavingThis ? 'Сохраняем...' : 'Сохранить изменения'}
              </button>

              <button
                className="outline"
                onClick={cancelEditingPost}
                disabled={isSavingThis}
              >
                Отмена
              </button>
            </div>
          </div>
        )}

        {confirmDeletePostId === post.id && (
          <div style={{
            marginTop: 10,
            padding: 12,
            borderRadius: 10,
            background: 'rgba(180,35,24,0.07)'
          }}>
            <strong>Удалить эту публикацию?</strong>

            <p className="hint">
              Она исчезнет из ленты. Связанные лайки,
              комментарии и сохранения тоже будут удалены.
            </p>

            <div style={{
              display: 'flex',
              gap: 8,
              flexWrap: 'wrap'
            }}>
              <button
                className="primary"
                onClick={() => void deletePost(post.id)}
                disabled={isDeletingThis}
              >
                <Trash2 size={15} />
                {isDeletingThis ? 'Удаляем...' : 'Да, удалить'}
              </button>

              <button
                className="outline"
                onClick={() => setConfirmDeletePostId(null)}
                disabled={isDeletingThis}
              >
                Отмена
              </button>
            </div>
          </div>
        )}
      </div>
    );
  };

  // Комментарии одной публикации
  const renderComments = (post: Post) => {
    if (openCommentsPost !== post.id) return null;

    return (
      <section
        className="comments-panel"
        style={{
          marginTop: 14,
          padding: 14,
          borderRadius: 12,
          background: 'var(--surface-soft)'
        }}
      >
        <h3 style={{ margin: '0 0 12px' }}>
          Комментарии ({post.comments})
        </h3>

        {(commentsByPost[post.id] ?? []).length === 0 ? (
          <p className="hint">
            Пока нет комментариев. Будь первым!
          </p>
        ) : (
          <div style={{
            display: 'grid',
            gap: 12,
            marginBottom: 14
          }}>
            {(commentsByPost[post.id] ?? []).map(comment => (
              <div
                key={comment.id}
                style={{
                  display: 'flex',
                  gap: 9,
                  alignItems: 'flex-start'
                }}
              >
                {comment.authorAvatar ? (
                  <img
                    src={comment.authorAvatar}
                    alt=""
                    style={{
                      width: 32,
                      height: 32,
                      borderRadius: '50%',
                      objectFit: 'cover',
                      flexShrink: 0
                    }}
                  />
                ) : (
                  <span
                    className="avatar"
                    style={{
                      width: 32,
                      height: 32,
                      minWidth: 32,
                      display: 'inline-flex',
                      alignItems: 'center',
                      justifyContent: 'center'
                    }}
                  >
                    {comment.author[0] || 'У'}
                  </span>
                )}

                <div style={{
                  minWidth: 0,
                  flex: 1
                }}>
                  <div className="comment-author-line" style={{
                    display: 'flex',
                    gap: 8,
                    flexWrap: 'nowrap',
                    alignItems: 'baseline',
                    minWidth: 0
                  }}>
                    <strong className={isMoonMemberName(comment.author) ? 'special-author-name' : ''}>{renderMemberName(comment.author)}</strong>
                    <small className="hint">
                      {formatCommentDate(comment.createdAt)}
                    </small>
                  </div>

                  <p style={{
                    margin: '4px 0 0',
                    whiteSpace: 'pre-wrap',
                    overflowWrap: 'anywhere'
                  }}>
                    {comment.content}
                  </p>
                </div>
              </div>
            ))}
          </div>
        )}

        <div className="comment-composer">
          <label className="comment-composer-label" htmlFor={`comment-${post.id}`}>
            <span className="composer-caption">ОСТАВЬ СВОИ МЫСЛИ</span>
            <textarea
              id={`comment-${post.id}`}
              className="comment-composer-input"
              rows={3}
              maxLength={2000}
              value={commentDrafts[post.id] ?? ''}
              onChange={e => {
                setCommentDrafts(current => ({
                  ...current,
                  [post.id]: e.target.value
                }));

                if (commentError) {
                  setCommentError('');
                }
              }}
              placeholder="Напиши несколько тёплых слов..."
              disabled={sendingComments.includes(post.id)}
            />
          </label>

          <div className="composer-footer">
            <small className="composer-counter">
              {(commentDrafts[post.id] ?? '').length} / 2000
            </small>
            <button
              className="primary composer-send"
              onClick={() => void addComment(post.id)}
              disabled={
                sendingComments.includes(post.id) ||
                !(commentDrafts[post.id] ?? '').trim()
              }
              aria-label="Отправить комментарий"
            >
              <Send size={16} />
              {sendingComments.includes(post.id) ? 'Отправляем...' : 'Отправить'}
            </button>
          </div>
        </div>

        {commentError && (
          <p style={{
            color: '#b42318',
            overflowWrap: 'anywhere',
            marginBottom: 0
          }}>
            {commentError}
          </p>
        )}
      </section>
    );
  };

  // Карточка публикации
  const renderPostCard = (p: Post) => (
    <article
      className={`post ${
        isMoonMemberName(p.author)
          ? `post-moon-member ${p.image ? 'post-moon-photo' : 'post-moon-text'}`
          : ''
      } ${isManyakPost(p, profile) ? 'post-wreath-member' : ''}`}
      key={p.id}
    >
      {isManyakPost(p, profile) && (
        <div className="post-wreath-ornament" aria-hidden="true" />
      )}
      <div className="posttop">
        <span className="avatar">
          {p.authorAvatar ? (
            <img
              src={p.authorAvatar}
              alt="Аватар автора"
              style={{
                width: 36,
                height: 36,
                borderRadius: '50%',
                objectFit: 'cover'
              }}
            />
          ) : (
            p.author[0] || 'У'
          )}
        </span>

        <div className={`post-author-meta ${isMoonMemberName(p.author) ? 'special-post-author-meta' : ''}`}>
          <b className={isMoonMemberName(p.author) ? 'special-author-name' : ''}>{renderMemberName(p.author)}</b>
          <small>Литературный дневник</small>
        </div>

        <MoreHorizontal className="more" />
      </div>

      {p.image && (
        <img
          className="postimage"
          src={p.image}
          alt="Фотография публикации"
          loading="lazy"
        />
      )}

      <div className="copy">{p.text}</div>

      <div className="meta">
        <span>{p.category}</span>
        <span>Публикация</span>
      </div>

      <div className="actions">
        <button
          className={p.liked ? 'liked' : ''}
          onClick={() => void like(p.id)}
          disabled={likingPosts.includes(p.id)}
          aria-label={p.liked ? 'Убрать лайк' : 'Поставить лайк'}
        >
          <Heart size={17} />{p.likes}
        </button>

        <button
          className={openCommentsPost === p.id ? 'liked' : ''}
          onClick={() => {
            setOpenCommentsPost(current =>
              current === p.id ? null : p.id
            );
            setCommentError('');
          }}
          aria-expanded={openCommentsPost === p.id}
          aria-label="Открыть комментарии"
        >
          <MessageCircle size={17} />{p.comments}
        </button>

        <button
          className={p.bookmarked ? 'save saved' : 'save'}
          onClick={() => void toggleBookmark(p.id)}
          disabled={bookmarkingPosts.includes(p.id)}
          aria-pressed={Boolean(p.bookmarked)}
        >
          <Bookmark
            size={17}
            fill={p.bookmarked ? 'currentColor' : 'none'}
          />
          {bookmarkingPosts.includes(p.id)
            ? 'Сохраняем...'
            : p.bookmarked
              ? 'Сохранено'
              : 'Сохранить'}
        </button>
      </div>

      {renderPostOwnerActions(p)}
      {renderComments(p)}
    </article>
  );

  return (
    <div className="shell" data-theme={theme}>
    <style>{`
      .shell[data-theme="light"] {
        --page-bg: #f7f1e9;
        --surface: #fffdf9;
        --surface-soft: #f1e7dc;
        --surface-tint: #faf3eb;
        --ink: #45372d;
        --muted: #938174;
        --accent: #bd9254;
        --accent-strong: #9b713b;
        --line: #e7d8c5;
        --soft-shadow: 0 12px 32px rgba(91, 67, 43, 0.08);
        --app-background: var(--page-bg);
        color-scheme: light;
        background: var(--page-bg);
        color: var(--ink);
      }

      .shell[data-theme="dark"] {
        /* Возвращаем первоначальную шоколадную палитру тёмной темы */
        --page-bg: #211d1d;
        --surface: #2b2525;
        --surface-soft: #342c2c;
        --surface-tint: #3a3031;
        --ink: #f0e5df;
        --muted: #b6a49c;
        --accent: #bd9254;
        --accent-strong: #dfb86e;
        --line: #4a3d3b;
        --soft-shadow: 0 14px 34px rgba(0, 0, 0, 0.24);
        --app-background: var(--page-bg);
        color-scheme: dark;
        background: var(--page-bg);
        color: var(--ink);
      }

      .shell[data-theme] {
        min-height: 100vh;
        background: var(--page-bg);
        color: var(--ink);
        transition: background-color 220ms ease, color 220ms ease;
      }

      .shell[data-theme] > header {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 12px;
        box-sizing: border-box;
        min-height: 76px;
        padding: max(8px, env(safe-area-inset-top)) 16px 10px;
        background: var(--page-bg);
        color: var(--ink);
        border-bottom: 1px solid var(--line);
      }

      .shell[data-theme] .brand {
        display: flex;
        align-items: center;
        gap: 11px;
        min-width: 0;
      }

      .shell[data-theme] .brand .mark {
        display: flex;
        align-items: center;
        justify-content: center;
        flex: 0 0 48px;
        width: 48px;
        height: 48px;
        box-sizing: border-box;
        color: var(--accent-strong);
        background: var(--surface);
        border: 1px solid var(--line);
        border-radius: 50%;
        box-shadow: 0 5px 16px rgba(120, 83, 75, 0.07);
        font-family: "Noto Naskh Arabic", "Amiri", Georgia, serif;
        font-size: 34px;
        line-height: 1;
      }

      .shell[data-theme] .brand > div {
        min-width: 0;
      }

      .shell[data-theme] .brand small {
        display: block;
        margin-top: 3px;
        font-size: 11px;
        line-height: 1.25;
      }

      .shell[data-theme] .brand b {
        display: block;
        color: var(--ink);
        font-family: Georgia, 'Times New Roman', serif;
        font-size: clamp(17px, 4.2vw, 21px);
        font-weight: 600;
        line-height: 1.12;
        letter-spacing: 0.1px;
      }

      .shell[data-theme] .brand small,
      .shell[data-theme] .hint,
      .shell[data-theme] .posttop small,
      .shell[data-theme] .heading small {
        color: var(--muted);
      }

      .shell[data-theme] .theme-toggle {
        width: 36px;
        height: 36px;
        display: inline-flex;
        align-items: center;
        justify-content: center;
        border: 1px solid var(--line);
        border-radius: 50%;
        background: var(--surface);
        color: var(--accent-strong);
        box-shadow: 0 4px 14px rgba(90, 65, 55, 0.05);
      }

      .shell[data-theme] .theme-toggle:active {
        transform: scale(0.96);
      }

      .shell[data-theme] > header .bare {
        display: inline-flex;
        align-items: center;
        justify-content: center;
        width: 36px;
        height: 36px;
        padding: 0;
      }

      .shell[data-theme] .heading h2,
      .shell[data-theme] .panel h2 {
        color: var(--ink);
        font-family: Georgia, 'Times New Roman', serif;
        font-weight: 500;
        letter-spacing: -0.3px;
      }

      .shell[data-theme] .heading {
        align-items: center;
      }

      .shell[data-theme] .chips {
        gap: 8px;
        padding: 5px 1px 12px;
        scrollbar-width: none;
      }

      .shell[data-theme] .chips::-webkit-scrollbar {
        display: none;
      }

      .shell[data-theme] .chip {
        border: 1px solid var(--line);
        border-radius: 999px;
        background: var(--surface);
        color: var(--muted);
        transition: background-color 180ms ease, color 180ms ease, border-color 180ms ease;
      }

      .shell[data-theme] .chip.active {
        border-color: var(--accent);
        background: var(--accent);
        color: #fffaf7;
        box-shadow: 0 5px 14px rgba(160, 111, 103, 0.16);
      }

      .shell[data-theme] .post {
        overflow: hidden;
        border: 1px solid var(--line);
        border-radius: 22px;
        background: var(--surface);
        color: var(--ink);
        box-shadow: var(--soft-shadow);
      }

      .shell[data-theme] .posttop {
        padding: 17px 17px 13px;
      }

      .shell[data-theme] .posttop b {
        color: var(--ink);
        font-family: Georgia, 'Times New Roman', serif;
        font-size: 16px;
        font-weight: 600;
      }

      .shell[data-theme] .avatar {
        overflow: hidden;
        border: 1px solid var(--line);
        background: var(--surface-soft);
        color: var(--accent-strong);
      }

      .shell[data-theme] .postimage {
        display: block;
        width: 100%;
        max-height: 390px;
        object-fit: cover;
      }

      .shell[data-theme] .copy {
        padding: 5px 18px 12px;
        color: var(--ink);
        font-family: Georgia, 'Times New Roman', serif;
        font-size: 16px;
        line-height: 1.75;
        white-space: pre-wrap;
        overflow-wrap: anywhere;
      }

      .shell[data-theme] .meta {
        padding: 0 18px 13px;
        color: var(--muted);
      }

      .shell[data-theme] .meta span:first-child {
        color: var(--accent-strong);
      }

      .shell[data-theme] .actions {
        border-top: 1px solid var(--line);
        padding: 10px 12px;
      }

      .shell[data-theme] .actions button,
      .shell[data-theme] .bare {
        color: var(--muted);
        background: transparent;
        border-color: transparent;
      }

      .shell[data-theme] .actions button.liked,
      .shell[data-theme] .actions button.saved {
        color: var(--accent-strong);
      }

      .shell[data-theme] .outline {
        border: 1px solid var(--line);
        border-radius: 999px;
        background: var(--surface);
        color: var(--accent-strong);
      }

      .shell[data-theme] .primary {
        border: 1px solid var(--accent);
        border-radius: 999px;
        background: var(--accent);
        color: #fffaf7;
        box-shadow: 0 6px 16px rgba(160, 111, 103, 0.15);
      }

      .shell[data-theme] .search,
      .shell[data-theme] input,
      .shell[data-theme] textarea,
      .shell[data-theme] select {
        border-color: var(--line);
        border-radius: 14px;
        background: var(--surface);
        color: var(--ink);
      }

      .shell[data-theme] input::placeholder,
      .shell[data-theme] textarea::placeholder {
        color: var(--muted);
        opacity: 0.8;
      }

      .shell[data-theme] .comments-panel,
      .shell[data-theme] .panel,
      .shell[data-theme] .empty {
        border-color: var(--line);
        background: var(--surface);
        color: var(--ink);
      }

      .shell[data-theme] .empty {
        border: 1px dashed var(--line);
        border-radius: 20px;
      }

      .shell[data-theme] > nav {
        border-top: 1px solid var(--line);
        background: var(--surface);
        box-shadow: 0 -8px 26px rgba(70, 50, 45, 0.045);
      }

      .shell[data-theme] > nav button {
        color: var(--muted);
        transition: color 180ms ease, transform 180ms ease;
      }

      .shell[data-theme] > nav button.selected {
        color: var(--accent-strong);
      }

      .shell[data-theme] > nav button.selected svg {
        stroke-width: 2.2;
      }

      .shell[data-theme] > footer {
        color: var(--muted);
        border-color: var(--line);
      }

      .shell[data-theme] .admin {
        border: 1px solid var(--line);
        background: var(--surface);
        color: var(--accent-strong);
      }

      .shell[data-theme] .post button,
      .shell[data-theme] .panel button,
      .shell[data-theme] .heading button {
        transition: background-color 180ms ease, color 180ms ease, transform 180ms ease;
      }

      .shell[data-theme] button:focus-visible,
      .shell[data-theme] input:focus-visible,
      .shell[data-theme] textarea:focus-visible {
        outline: 2px solid var(--accent);
        outline-offset: 3px;
      }

      @media (prefers-reduced-motion: reduce) {
        .shell[data-theme] *,
        .shell[data-theme] *::before,
        .shell[data-theme] *::after {
          transition-duration: 0.01ms !important;
          animation-duration: 0.01ms !important;
        }
      }

      /* Компактная шапка с лёгкими орнаментами */
      .shell[data-theme] > header {
        position: relative;
        isolation: isolate;
        overflow: hidden;
        background-color: var(--page-bg);
        background-image:
          radial-gradient(ellipse at 4% 5%, color-mix(in srgb, var(--accent) 12%, transparent) 0 2px, transparent 3px),
          repeating-radial-gradient(ellipse at 2% 12%, transparent 0 18px, color-mix(in srgb, var(--accent) 12%, transparent) 18.5px 19.5px, transparent 20px 31px),
          radial-gradient(ellipse at 96% 0%, color-mix(in srgb, var(--accent) 9%, transparent), transparent 42%);
        border-bottom: 1px solid color-mix(in srgb, var(--accent) 35%, var(--line));
      }

      .shell[data-theme] > header::after {
        content: '';
        position: absolute;
        left: 18px;
        right: 18px;
        bottom: 0;
        height: 1px;
        background: linear-gradient(90deg, transparent, var(--accent), transparent);
        opacity: 0.5;
        pointer-events: none;
      }

      .shell[data-theme] .brand,
      .shell[data-theme] > header > div:last-child {
        position: relative;
        z-index: 1;
      }

      .shell[data-theme] .brand .mark {
        position: relative;
        isolation: isolate;
        overflow: hidden;
        border: 1.5px solid var(--accent) !important;
        background:
          radial-gradient(circle at center, var(--surface) 0 47%, transparent 48%),
          repeating-conic-gradient(from 0deg, color-mix(in srgb, var(--accent) 18%, var(--surface)) 0deg 2deg, var(--surface) 2deg 15deg);
        box-shadow: 0 5px 16px rgba(120, 83, 45, 0.09), inset 0 0 0 3px color-mix(in srgb, var(--accent) 13%, transparent);
      }

      .shell[data-theme] .brand .mark::before {
        content: '';
        position: absolute;
        inset: 5px;
        border: 1px solid color-mix(in srgb, var(--accent) 66%, transparent);
        border-radius: 50%;
        background: repeating-conic-gradient(from 22.5deg, transparent 0deg 14deg, color-mix(in srgb, var(--accent) 22%, transparent) 14deg 15deg, transparent 15deg 30deg);
        -webkit-mask: radial-gradient(circle, transparent 0 55%, #000 56% 64%, transparent 65%);
        mask: radial-gradient(circle, transparent 0 55%, #000 56% 64%, transparent 65%);
        pointer-events: none;
      }

      .shell[data-theme] .brand .mark::after {
        content: '';
        position: absolute;
        inset: 10px;
        border: 1px solid color-mix(in srgb, var(--accent) 42%, transparent);
        border-radius: 9px;
        transform: rotate(45deg);
        pointer-events: none;
      }

      .shell[data-theme] .brand .mark-letter {
        position: relative;
        z-index: 2;
        display: block;
        color: var(--accent-strong);
        text-shadow: 0 2px 7px color-mix(in srgb, var(--accent) 25%, transparent);
      }

      /* Имена авторов в одну строку */
      .shell[data-theme] .posttop {
        display: flex;
        align-items: center;
        gap: 10px;
        min-width: 0;
      }

      .shell[data-theme] .posttop .post-author-meta {
        flex: 1 1 0;
        min-width: 0;
        overflow: hidden;
      }

      .shell[data-theme] .posttop .post-author-meta > b {
        display: block;
        min-width: 0;
        max-width: 100%;
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
        font-size: clamp(13px, 3.8vw, 16px);
      }

      .shell[data-theme] .posttop .post-author-meta > b > span {
        display: inline-flex;
        max-width: 100%;
        min-width: 0;
        flex-wrap: nowrap;
        white-space: nowrap;
        vertical-align: middle;
      }

      .shell[data-theme] .posttop .more {
        flex: 0 0 auto;
      }

      .shell[data-theme] .comment-author-line {
        display: flex;
        min-width: 0;
        align-items: baseline;
        gap: 7px;
        overflow: hidden;
      }

      .shell[data-theme] .comment-author-line > strong {
        display: block;
        flex: 0 1 auto;
        min-width: 0;
        max-width: 72%;
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
        font-size: 14px;
      }

      .shell[data-theme] .comment-author-line > strong > span {
        display: inline-flex;
        max-width: 100%;
        min-width: 0;
        overflow: hidden;
        vertical-align: middle;
      }

      .shell[data-theme] .comment-author-line > small {
        flex: 0 0 auto;
        white-space: nowrap;
        font-size: 11px;
      }

      /* Поля не увеличивают экран при фокусе */
      .shell[data-theme] input:not([type="file"]),
      .shell[data-theme] textarea,
      .shell[data-theme] select {
        box-sizing: border-box;
        width: 100%;
        max-width: 100%;
        min-width: 0;
        font-size: 16px !important;
        line-height: 1.55;
        -webkit-text-size-adjust: 100%;
        touch-action: manipulation;
        -webkit-appearance: none;
        appearance: none;
      }

      .shell[data-theme] textarea {
        min-height: 104px;
        padding: 16px 17px;
        border: 1px solid var(--line) !important;
        border-radius: 19px !important;
        background: linear-gradient(145deg, var(--surface-tint), var(--surface)) !important;
        color: var(--ink) !important;
        box-shadow: inset 0 1px 0 rgba(255,255,255,0.42), 0 6px 18px rgba(74,54,39,0.045);
        font-family: Georgia, 'Times New Roman', serif;
        resize: vertical;
        outline: none;
        transition: border-color 180ms ease, box-shadow 180ms ease, background 180ms ease;
      }

      .shell[data-theme] textarea:focus {
        border-color: var(--accent) !important;
        box-shadow: 0 0 0 3px color-mix(in srgb, var(--accent) 16%, transparent), 0 8px 22px rgba(74,54,39,0.07);
      }

      .shell[data-theme] textarea::placeholder {
        color: var(--muted) !important;
        font-family: Georgia, 'Times New Roman', serif;
        font-size: 15px;
        font-style: italic;
        opacity: 0.86;
      }

      .shell[data-theme] .comment-composer {
        position: relative;
        display: block;
        margin-top: 5px;
        padding: 9px 10px 10px;
        border: 1px solid var(--line);
        border-radius: 21px;
        background: linear-gradient(135deg, var(--surface-tint), var(--surface));
        box-shadow: 0 7px 20px rgba(74,54,39,0.045);
      }

      .shell[data-theme] .composer-caption {
        display: block;
        margin: 3px 4px 7px;
        color: var(--accent-strong);
        font-family: Arial, sans-serif;
        font-size: 9px;
        font-weight: 700;
        letter-spacing: 1.7px;
      }

      .shell[data-theme] .comment-composer-input {
        min-height: 78px;
        padding: 9px 10px 7px;
        border: 0 !important;
        border-radius: 13px !important;
        background: transparent !important;
        box-shadow: none !important;
      }

      .shell[data-theme] .post-composer-label {
        display: block;
        margin-top: 18px;
        color: var(--ink);
        font-family: Georgia, 'Times New Roman', serif;
        font-size: 15px;
      }

      .shell[data-theme] .post-composer-input {
        min-height: 210px;
        margin-top: 9px;
        padding: 20px;
        border-radius: 23px !important;
        background:
          linear-gradient(145deg, var(--surface-tint), var(--surface)) !important;
        line-height: 1.75;
        box-shadow: inset 0 1px 0 rgba(255,255,255,0.5), 0 10px 26px rgba(74,54,39,0.055);
      }

      .shell[data-theme] .edit-post-input,
      .shell[data-theme] .profile-bio-input {
        min-height: 125px;
        margin-top: 7px;
        border-radius: 19px !important;
      }

      .shell[data-theme] > main {
        padding-bottom: calc(118px + env(safe-area-inset-bottom)) !important;
        background-image: radial-gradient(ellipse at 8% 0%, color-mix(in srgb, var(--accent) 5%, transparent), transparent 38%);
      }

      .shell[data-theme] > nav,
      .shell[data-theme] > nav.bottom-island {
        position: fixed !important;
        left: 12px !important;
        right: 12px !important;
        bottom: calc(10px + env(safe-area-inset-bottom)) !important;
        z-index: 1000 !important;
        display: grid !important;
        grid-template-columns: repeat(5, minmax(0, 1fr)) !important;
        align-items: center !important;
        justify-content: stretch !important;
        gap: 4px !important;
        width: auto !important;
        max-width: 520px !important;
        height: 74px !important;
        margin: 0 auto !important;
        padding: 7px 9px !important;
        box-sizing: border-box !important;
        overflow: visible !important;
        border: 1px solid color-mix(in srgb, var(--accent) 32%, var(--line)) !important;
        border-radius: 26px !important;
        background: color-mix(in srgb, var(--surface) 91%, transparent) !important;
        box-shadow: 0 12px 34px rgba(44, 32, 24, 0.16), inset 0 1px 0 rgba(255,255,255,0.48) !important;
        -webkit-backdrop-filter: blur(20px) saturate(1.25);
        backdrop-filter: blur(20px) saturate(1.25);
      }

      .shell[data-theme] > nav .nav-item {
        display: flex !important;
        position: relative;
        flex-direction: column !important;
        align-items: center !important;
        justify-content: center !important;
        gap: 4px !important;
        width: 100% !important;
        min-width: 0 !important;
        height: 58px !important;
        margin: 0 !important;
        padding: 4px 2px !important;
        border: 0 !important;
        border-radius: 18px !important;
        background: transparent !important;
        color: var(--muted) !important;
        font-size: 10px !important;
        line-height: 1 !important;
        font-weight: 500;
        white-space: nowrap;
        transform: none !important;
        box-shadow: none !important;
        -webkit-tap-highlight-color: transparent;
      }

      .shell[data-theme] > nav .nav-item svg {
        display: block;
        flex: 0 0 auto;
        width: 21px;
        height: 21px;
        transition: color 180ms ease, opacity 180ms ease;
      }

      .shell[data-theme] > nav .nav-item.selected:not(.nav-create) {
        color: var(--accent-strong) !important;
        background: color-mix(in srgb, var(--accent) 10%, transparent) !important;
      }

      .shell[data-theme] > nav .nav-item.selected:not(.nav-create)::after {
        content: '';
        position: absolute;
        bottom: 1px;
        left: 50%;
        width: 4px;
        height: 4px;
        border-radius: 50%;
        background: var(--accent-strong);
        transform: translateX(-50%);
      }

      .shell[data-theme] > nav .nav-item.nav-create {
        display: flex !important;
        align-items: center !important;
        justify-content: center !important;
        justify-self: center !important;
        align-self: center !important;
        width: 50px !important;
        min-width: 50px !important;
        height: 50px !important;
        padding: 0 !important;
        margin: 0 !important;
        border: 1px solid color-mix(in srgb, var(--accent-strong) 55%, var(--accent)) !important;
        border-radius: 50% !important;
        background: linear-gradient(145deg, #c99d5d, #a97936) !important;
        color: #fffaf1 !important;
        box-shadow: 0 6px 16px rgba(139, 94, 39, 0.28), inset 0 1px 0 rgba(255,255,255,0.45) !important;
        transform: none !important;
        top: 0 !important;
      }

      .shell[data-theme] > nav .nav-item.nav-create svg {
        width: 24px;
        height: 24px;
        stroke-width: 2;
      }

      .shell[data-theme] > nav .nav-item.nav-create span {
        display: none !important;
      }

      .shell[data-theme] > nav .nav-item:active {
        transform: scale(0.96) !important;
      }

      .shell[data-theme] > nav .nav-item.nav-create:active {
        transform: scale(0.96) !important;
      }

      .shell[data-theme] .post {
        background-image: radial-gradient(ellipse at 100% 0%, color-mix(in srgb, var(--accent) 7%, transparent), transparent 38%);
      }

      .shell[data-theme] .posttop .avatar {
        flex: 0 0 40px;
        width: 40px;
        height: 40px;
        border-radius: 50%;
      }

      @media (max-width: 360px) {
        .shell[data-theme] > header {
          padding-left: 12px;
          padding-right: 12px;
        }

        .shell[data-theme] .brand {
          gap: 8px;
        }

        .shell[data-theme] .brand .mark {
          flex-basis: 43px;
          width: 43px;
          height: 43px;
          font-size: 30px;
        }

        .shell[data-theme] .brand b {
          font-size: 16px;
        }

        .shell[data-theme] .brand small {
          font-size: 10px;
        }

        .shell[data-theme] > nav,
        .shell[data-theme] > nav.bottom-island {
          left: 8px !important;
          right: 8px !important;
          gap: 1px !important;
          padding-left: 5px !important;
          padding-right: 5px !important;
        }

        .shell[data-theme] > nav .nav-item {
          font-size: 9px !important;
        }
      }

      @media (prefers-reduced-motion: reduce) {
        .shell[data-theme] > nav .nav-item,
        .shell[data-theme] > nav .nav-item svg {
          transition: none !important;
        }
      }

      .shell[data-theme] > header {
        min-height: 82px;
      }

      .shell[data-theme] .header-flourish {
        position: absolute;
        top: -5px;
        right: 0;
        width: 170px;
        height: 82px;
        color: var(--accent-strong);
        opacity: 0.34;
        pointer-events: none;
        z-index: 0;
      }

      .shell[data-theme="dark"] .header-flourish {
        opacity: 0.42;
      }

      .shell[data-theme] .brand .mark {
        background: radial-gradient(circle at center, var(--surface) 0 48%, color-mix(in srgb, var(--accent) 10%, var(--surface)) 49% 100%) !important;
        border: 1.5px solid var(--accent) !important;
        box-shadow: 0 5px 16px color-mix(in srgb, var(--accent) 18%, transparent), inset 0 0 0 3px color-mix(in srgb, var(--accent) 12%, transparent) !important;
      }

      .shell[data-theme] .brand .mark::before {
        inset: 3px !important;
        border: 1px solid color-mix(in srgb, var(--accent) 58%, transparent) !important;
        background: none !important;
        -webkit-mask: none !important;
        mask: none !important;
      }

      .shell[data-theme] .brand .mark::after {
        inset: 8px !important;
        border: 1px solid color-mix(in srgb, var(--accent) 34%, transparent) !important;
        border-radius: 8px !important;
      }

      .shell[data-theme] .mark-ornament {
        position: absolute;
        inset: 0;
        z-index: 1;
        width: 100%;
        height: 100%;
        color: color-mix(in srgb, var(--accent-strong) 83%, transparent);
        pointer-events: none;
      }

      .shell[data-theme] .brand .mark-letter {
        z-index: 3;
        font-size: 30px;
        line-height: 1;
        text-shadow: 0 1px 5px color-mix(in srgb, var(--accent) 23%, transparent);
      }

      .shell[data-theme] .member-name {
        display: inline-flex;
        align-items: center;
        gap: 5px;
        max-width: 100%;
        min-width: 0;
        vertical-align: middle;
        white-space: nowrap;
        flex-wrap: nowrap;
        overflow: hidden;
      }

      .shell[data-theme] .member-name-text {
        display: inline-block;
        min-width: 0;
        max-width: 100%;
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
      }

      .shell[data-theme] .member-name-crescent {
        flex: 0 0 auto;
        color: #c99a32;
        font-size: 17px;
        line-height: 1;
      }

      .shell[data-theme] .member-name-arabic {
        flex: 0 0 auto;
        color: #c99a32;
        font-size: 14px;
        font-weight: 700;
        line-height: 1.2;
      }

      .shell[data-theme] .posttop .post-author-meta > b,
      .shell[data-theme] .comment-author-line > strong {
        min-width: 0;
        white-space: nowrap !important;
        overflow: hidden;
        text-overflow: ellipsis;
      }

      .shell[data-theme] .posttop .post-author-meta > b .member-name,
      .shell[data-theme] .comment-author-line > strong .member-name {
        max-width: 100%;
        min-width: 0;
        vertical-align: middle;
      }

      .shell[data-theme] input:not([type="file"]),
      .shell[data-theme] textarea,
      .shell[data-theme] select,
      .shell[data-theme] .comment-composer-input,
      .shell[data-theme] .post-composer-input {
        font-size: 16px !important;
        -webkit-text-size-adjust: 100% !important;
        text-size-adjust: 100% !important;
        touch-action: manipulation;
        scroll-margin-bottom: 150px;
      }

      .shell[data-theme] .comment-composer {
        display: block;
        margin-top: 12px;
        padding: 13px 14px 11px;
        border: 1px solid color-mix(in srgb, var(--accent) 38%, var(--line));
        border-radius: 22px;
        background: linear-gradient(145deg, var(--surface-tint), var(--surface));
        box-shadow: 0 8px 24px rgba(58, 42, 31, 0.07), inset 0 1px 0 rgba(255,255,255,0.42);
      }

      .shell[data-theme] .comment-composer-label {
        display: block;
        min-width: 0;
      }

      .shell[data-theme] .comment-composer-input {
        display: block;
        width: 100%;
        min-height: 68px;
        padding: 8px 3px 4px;
        border: 0 !important;
        border-radius: 0 !important;
        background: transparent !important;
        box-shadow: none !important;
        color: var(--ink) !important;
        font-family: Georgia, 'Times New Roman', serif;
        font-size: 16px !important;
        line-height: 1.55;
        resize: none;
      }

      .shell[data-theme] .comment-composer-input:focus {
        border: 0 !important;
        outline: none !important;
        box-shadow: none !important;
      }

      .shell[data-theme] .comment-composer-input::placeholder {
        color: var(--muted) !important;
        font-style: italic;
      }

      .shell[data-theme] .composer-footer {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 10px;
        padding-top: 9px;
        border-top: 1px solid color-mix(in srgb, var(--accent) 20%, var(--line));
      }

      .shell[data-theme] .composer-counter {
        color: var(--muted);
        font-size: 11px;
        letter-spacing: 0.2px;
      }

      .shell[data-theme] .composer-send {
        display: inline-flex;
        align-items: center;
        justify-content: center;
        gap: 7px;
        min-height: 38px;
        padding: 8px 15px;
        border-radius: 999px;
        font-size: 13px;
        line-height: 1;
      }

      .shell[data-theme] .post-composer-card {
        margin-top: 15px;
        padding: 16px;
        border: 1px solid color-mix(in srgb, var(--accent) 38%, var(--line));
        border-radius: 24px;
        background: linear-gradient(145deg, var(--surface-tint), var(--surface));
        box-shadow: 0 10px 28px rgba(58, 42, 31, 0.075), inset 0 1px 0 rgba(255,255,255,0.46);
      }

      .shell[data-theme] .post-composer-heading {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 12px;
      }

      .shell[data-theme] .post-composer-heading > div {
        display: grid;
        gap: 4px;
        min-width: 0;
      }

      .shell[data-theme] .post-composer-subtitle {
        color: var(--muted);
        font-family: Georgia, 'Times New Roman', serif;
        font-size: 12px;
        font-style: italic;
      }

      .shell[data-theme] .post-composer-emblem {
        display: grid;
        place-items: center;
        flex: 0 0 38px;
        width: 38px;
        height: 38px;
        border: 1px solid var(--line);
        border-radius: 50%;
        color: var(--accent-strong);
        background: var(--surface);
      }

      .shell[data-theme] .post-composer-label {
        display: block;
        margin-top: 10px;
      }

      .shell[data-theme] .post-composer-input {
        display: block;
        width: 100%;
        min-height: 210px;
        padding: 16px 3px 12px;
        border: 0 !important;
        border-top: 1px solid color-mix(in srgb, var(--accent) 22%, var(--line)) !important;
        border-radius: 0 !important;
        background: transparent !important;
        color: var(--ink) !important;
        box-shadow: none !important;
        font-family: Georgia, 'Times New Roman', serif;
        font-size: 17px !important;
        line-height: 1.8;
        resize: vertical;
      }

      .shell[data-theme] .post-composer-input:focus {
        outline: none !important;
        box-shadow: none !important;
        border-color: var(--accent) !important;
      }

      .shell[data-theme] .post-composer-input::placeholder {
        color: var(--muted) !important;
        font-size: 16px;
        font-style: italic;
      }

      .shell[data-theme] .post-composer-footer {
        margin-top: 2px;
      }

      .shell[data-theme] > nav.bottom-island {
        transform: translateZ(0);
        will-change: transform;
      }

      .shell[data-theme] > nav.bottom-island .nav-item {
        position: relative !important;
        inset: auto !important;
        align-self: center !important;
        justify-self: center !important;
        translate: 0 0 !important;
        line-height: 1 !important;
      }

      .shell[data-theme] > nav.bottom-island .nav-item.nav-create {
        position: relative !important;
        display: grid !important;
        place-items: center !important;
        align-self: center !important;
        justify-self: center !important;
        top: auto !important;
        bottom: auto !important;
        left: auto !important;
        right: auto !important;
        margin: 0 !important;
        padding: 0 !important;
        line-height: 0 !important;
        vertical-align: middle !important;
        translate: 0 0 !important;
        transform: translateY(0) !important;
      }

      .shell[data-theme] > nav.bottom-island .nav-item.nav-create svg {
        display: block;
        margin: auto;
        transform: translateY(0);
      }

      .shell[data-theme] > nav.bottom-island .nav-item:not(.nav-create) {
        transition: color 220ms ease, background 220ms ease, transform 220ms cubic-bezier(.2,.8,.2,1);
      }

      .shell[data-theme] > nav.bottom-island .nav-item.selected:not(.nav-create) {
        transform: translateY(-2px) !important;
      }

      .shell[data-theme] > nav.bottom-island .nav-item.nav-create:active {
        transform: scale(0.94) translateY(0) !important;
      }

      @media (max-width: 380px) {
        .shell[data-theme] .brand b {
          font-size: clamp(15px, 4vw, 18px);
        }
        .shell[data-theme] .brand small {
          font-size: 9px;
        }
        .shell[data-theme] .brand .mark {
          flex-basis: 44px;
          width: 44px;
          height: 44px;
        }
        .shell[data-theme] .member-name-arabic {
          font-size: 12px;
        }
        .shell[data-theme] .posttop .post-author-meta > b {
          font-size: 13px;
        }
      }

      .shell[data-theme] {
        position: relative;
        width: 100%;
        max-width: 100%;
        min-height: 100dvh;
        box-sizing: border-box;
        overflow-x: clip;
      }

      .shell[data-theme] > header {
        position: relative !important;
        display: flex !important;
        flex-flow: row nowrap !important;
        align-items: center !important;
        justify-content: space-between !important;
        gap: 9px !important;
        width: 100% !important;
        height: 82px !important;
        min-height: 82px !important;
        max-height: 82px !important;
        box-sizing: border-box !important;
        padding: 8px 13px !important;
        margin: 0 !important;
        overflow: hidden !important;
      }

      .shell[data-theme] .brand {
        display: flex !important;
        flex: 1 1 auto !important;
        align-items: center !important;
        gap: 9px !important;
        width: auto !important;
        min-width: 0 !important;
        max-width: calc(100% - 84px) !important;
        margin: 0 !important;
      }

      .shell[data-theme] .brand .mark {
        display: flex !important;
        position: relative !important;
        flex: 0 0 46px !important;
        width: 46px !important;
        height: 46px !important;
        min-width: 46px !important;
        margin: 0 !important;
      }

      .shell[data-theme] .brand > div {
        display: block !important;
        flex: 1 1 auto !important;
        width: 0 !important;
        min-width: 0 !important;
        overflow: hidden !important;
      }

      .shell[data-theme] .brand b {
        display: block !important;
        width: 100% !important;
        overflow: hidden !important;
        text-overflow: ellipsis !important;
        white-space: nowrap !important;
        font-size: clamp(14px, 4vw, 18px) !important;
        line-height: 1.15 !important;
      }

      .shell[data-theme] .brand small {
        display: block !important;
        width: 100% !important;
        overflow: hidden !important;
        text-overflow: ellipsis !important;
        white-space: nowrap !important;
        font-size: 10px !important;
        line-height: 1.2 !important;
      }

      .shell[data-theme] > header > div:last-child {
        display: flex !important;
        flex: 0 0 auto !important;
        align-items: center !important;
        justify-content: flex-end !important;
        gap: 6px !important;
        width: auto !important;
        min-width: 76px !important;
        margin: 0 !important;
      }

      .shell[data-theme] .header-flourish {
        top: 0 !important;
        right: 0 !important;
        width: 116px !important;
        height: 78px !important;
        opacity: 0.2 !important;
      }

      .shell[data-theme] > main {
        display: block;
        width: 100%;
        max-width: 100%;
        box-sizing: border-box;
        margin: 0 auto !important;
        padding-top: 14px !important;
        padding-bottom: calc(112px + env(safe-area-inset-bottom)) !important;
        overflow: visible;
      }

      .shell[data-theme] > nav.bottom-island {
        position: fixed !important;
        left: 50% !important;
        right: auto !important;
        bottom: calc(10px + env(safe-area-inset-bottom)) !important;
        transform: translateX(-50%) !important;
        display: grid !important;
        grid-template-columns: repeat(5, minmax(0, 1fr)) !important;
        align-items: center !important;
        justify-content: stretch !important;
        gap: 3px !important;
        width: min(520px, calc(100vw - 24px)) !important;
        max-width: calc(100vw - 24px) !important;
        height: 74px !important;
        min-height: 74px !important;
        max-height: 74px !important;
        margin: 0 !important;
        padding: 7px 8px !important;
        box-sizing: border-box !important;
        overflow: visible !important;
        border: 1px solid color-mix(in srgb, var(--accent) 36%, var(--line)) !important;
        border-radius: 25px !important;
        background: color-mix(in srgb, var(--surface) 94%, transparent) !important;
        box-shadow: 0 12px 34px rgba(20, 14, 12, 0.24), inset 0 1px 0 rgba(255,255,255,0.12) !important;
        -webkit-backdrop-filter: blur(20px) saturate(1.2) !important;
        backdrop-filter: blur(20px) saturate(1.2) !important;
        z-index: 9999 !important;
      }

      .shell[data-theme] > nav.bottom-island .nav-item {
        position: relative !important;
        display: flex !important;
        flex-flow: column nowrap !important;
        align-items: center !important;
        justify-content: center !important;
        justify-self: stretch !important;
        align-self: center !important;
        gap: 4px !important;
        width: 100% !important;
        min-width: 0 !important;
        max-width: 100% !important;
        height: 58px !important;
        min-height: 58px !important;
        margin: 0 !important;
        padding: 3px 1px !important;
        border: 0 !important;
        border-radius: 16px !important;
        background: transparent !important;
        color: var(--muted) !important;
        font-size: 10px !important;
        font-weight: 500 !important;
        line-height: 1 !important;
        white-space: nowrap !important;
        transform: none !important;
        box-shadow: none !important;
      }

      .shell[data-theme] > nav.bottom-island .nav-item svg {
        display: block !important;
        flex: 0 0 auto !important;
        width: 21px !important;
        height: 21px !important;
        margin: 0 !important;
      }

      .shell[data-theme] > nav.bottom-island .nav-item.selected:not(.nav-create) {
        color: var(--accent-strong) !important;
        background: color-mix(in srgb, var(--accent) 11%, transparent) !important;
      }

      .shell[data-theme] > nav.bottom-island .nav-item.nav-create {
        display: flex !important;
        position: relative !important;
        align-items: center !important;
        justify-content: center !important;
        justify-self: center !important;
        align-self: center !important;
        flex: 0 0 50px !important;
        width: 50px !important;
        min-width: 50px !important;
        max-width: 50px !important;
        height: 50px !important;
        min-height: 50px !important;
        max-height: 50px !important;
        margin: 0 !important;
        padding: 0 !important;
        border: 1px solid #d5ad68 !important;
        border-radius: 50% !important;
        background: linear-gradient(145deg, #c99d5d, #a97936) !important;
        color: #fffaf1 !important;
        box-shadow: 0 6px 16px rgba(139, 94, 39, 0.28), inset 0 1px 0 rgba(255,255,255,0.35) !important;
        line-height: 0 !important;
        transform: none !important;
        top: auto !important;
        bottom: auto !important;
      }

      .shell[data-theme] > nav.bottom-island .nav-item.nav-create svg {
        display: block !important;
        width: 24px !important;
        height: 24px !important;
        margin: 0 !important;
        transform: none !important;
      }

      .shell[data-theme] > nav.bottom-island .nav-item.nav-create span {
        display: none !important;
      }

      .shell[data-theme] > nav.bottom-island .nav-item:active {
        transform: scale(0.96) !important;
      }

      .shell[data-theme] > nav.bottom-island .nav-item.nav-create:active {
        transform: scale(0.94) !important;
      }

      .shell[data-theme] > footer {
        padding-bottom: calc(100px + env(safe-area-inset-bottom));
      }

      .shell[data-theme="dark"] .post,
      .shell[data-theme="dark"] .panel,
      .shell[data-theme="dark"] .comments-panel,
      .shell[data-theme="dark"] .comment-composer,
      .shell[data-theme="dark"] .post-composer-card {
        background-color: var(--surface);
      }

      .shell[data-theme="dark"] .post,
      .shell[data-theme="dark"] .panel,
      .shell[data-theme="dark"] .comments-panel {
        border-color: var(--line);
      }

      .shell[data-theme="dark"] > nav.bottom-island {
        background: color-mix(in srgb, #2b2525 94%, transparent) !important;
      }

      /* Логотип: чуть крупнее, без внутреннего геометрического узора */
      .shell[data-theme] .brand .mark {
        flex: 0 0 58px !important;
        width: 58px !important;
        min-width: 58px !important;
        height: 58px !important;
        background: var(--surface) !important;
        border: 1.5px solid var(--accent) !important;
        box-shadow: 0 5px 16px color-mix(in srgb, var(--accent) 18%, transparent) !important;
      }

      .shell[data-theme] .brand .mark::before,
      .shell[data-theme] .brand .mark::after,
      .shell[data-theme] .mark-ornament {
        display: none !important;
        content: none !important;
      }

      .shell[data-theme] .brand .mark-letter {
        display: block;
        position: relative;
        z-index: 1;
        color: var(--accent-strong);
        font-size: 43px !important;
        line-height: 1;
        text-shadow: none !important;
      }

      /* Золотое имя выбранного участника */
      .shell[data-theme] .member-name-special {
        display: inline-flex !important;
        align-items: center !important;
        flex-wrap: nowrap !important;
        gap: 3px !important;
        max-width: 100% !important;
        min-width: 0 !important;
        overflow: visible !important;
        white-space: nowrap !important;
        vertical-align: middle;
      }

      .shell[data-theme] .member-name-special .member-name-text {
        flex: 0 1 auto !important;
        min-width: 0 !important;
        max-width: none !important;
        overflow: visible !important;
        color: #C99A32 !important;
        font-weight: 800 !important;
        text-shadow: 0 1px 7px rgba(201,154,50,0.22);
        letter-spacing: -0.25px;
        text-overflow: clip !important;
      }

      .shell[data-theme] .member-name-special .member-name-crescent {
        flex: 0 0 auto !important;
        color: #C99A32 !important;
        font-size: 14px !important;
        line-height: 1 !important;
      }

      .shell[data-theme] .member-name-special .member-name-arabic {
        flex: 0 0 auto !important;
        color: #C99A32 !important;
        font-size: 11px !important;
        font-weight: 800 !important;
        line-height: 1.1 !important;
        white-space: nowrap !important;
      }

      .shell[data-theme] .posttop .post-author-meta > b .member-name-special {
        max-width: 100% !important;
        gap: 3px !important;
      }

      .shell[data-theme] .posttop .post-author-meta > b .member-name-special .member-name-text {
        font-size: 12.5px !important;
      }

      .shell[data-theme] .comment-author-line > strong .member-name-special .member-name-text {
        font-size: 12px !important;
      }

      @media (max-width: 380px) {
        .shell[data-theme] .posttop .post-author-meta > b .member-name-special .member-name-text {
          font-size: 11.5px !important;
          letter-spacing: -0.4px;
        }
        .shell[data-theme] .member-name-special .member-name-arabic {
          font-size: 10px !important;
        }
      }

      /* Золотая ветка сакуры — только на публикациях Gusainieva Patimat. */
      .shell[data-theme] .post.post-moon-member {
        position: relative;
        isolation: isolate;
        border-color: color-mix(in srgb, #C99A32 34%, var(--line));
      }

      .shell[data-theme] .post.post-moon-member::before,
      .shell[data-theme] .post.post-moon-member::after {
        content: '';
        position: absolute;
        z-index: 0;
        display: block;
        pointer-events: none;
        background-image: url("${sakuraBranchImage}");
        background-repeat: no-repeat;
        background-size: contain;
      }

      /* Текстовая публикация: ветка — лёгкий водяной знак в углу за текстом. */
      .shell[data-theme] .post.post-moon-text::before {
        top: 54px;
        right: -24px;
        width: 205px;
        height: 164px;
        opacity: 0.22;
        background-position: top right;
      }

      .shell[data-theme] .post.post-moon-text::after {
        display: none;
      }

      /* Фото-публикация: видны только обрезанные части ветки у разных краёв. */
      .shell[data-theme] .post.post-moon-photo::before {
        z-index: 2;
        top: 64px;
        left: -28px;
        width: 142px;
        height: 126px;
        opacity: 0.55;
        background-size: 218px auto;
        background-position: left top;
      }

      .shell[data-theme] .post.post-moon-photo::after {
        z-index: 2;
        right: -24px;
        bottom: 48px;
        width: 148px;
        height: 132px;
        opacity: 0.55;
        background-size: 226px auto;
        background-position: right bottom;
        transform: scaleX(-1);
      }

      .shell[data-theme] .post.post-moon-member > :not(.post-wreath-ornament) {
        position: relative;
        z-index: 1;
      }

      /* Изумрудный венок — только над публикациями аккаунта @manyak_05. */
      .shell[data-theme] .post.post-wreath-member .post-wreath-ornament {
        display: block;
        position: relative;
        z-index: 3;
        width: min(220px, 72%);
        height: 76px;
        margin: -4px auto -3px;
        pointer-events: none;
        background-image: url("${emeraldWreathImage}");
        background-position: center;
        background-repeat: no-repeat;
        background-size: contain;
        opacity: 0.96;
      }

      /* Машинописная типографика публикаций */
      .shell[data-theme] .post .copy {
        padding: 14px 21px 16px !important;
        color: var(--ink) !important;
        font-family: 'Courier New', 'Courier Prime', 'Liberation Mono', monospace !important;
        font-size: 15px !important;
        font-weight: 500;
        line-height: 1.72 !important;
        letter-spacing: 0.12px;
        white-space: pre-wrap;
        overflow-wrap: anywhere;
        text-shadow: 0 0.2px 0 currentColor;
      }

      .shell[data-theme="dark"] .post .copy {
        color: #eee2d3 !important;
      }

      /* Кнопка админки расположена выше нижней панели */
      .shell[data-theme] > .admin {
        position: fixed !important;
        right: max(18px, calc((100vw - 520px) / 2 + 18px)) !important;
        bottom: calc(96px + env(safe-area-inset-bottom)) !important;
        z-index: 10020 !important;
        display: flex !important;
        align-items: center !important;
        justify-content: center !important;
        width: 44px !important;
        height: 44px !important;
        min-width: 44px !important;
        min-height: 44px !important;
        padding: 0 !important;
        border: 1px solid color-mix(in srgb, var(--accent) 58%, var(--line)) !important;
        border-radius: 50% !important;
        background: var(--surface) !important;
        color: var(--accent-strong) !important;
        box-shadow: 0 6px 20px rgba(30, 20, 15, 0.18) !important;
      }

      .shell[data-theme] > .admin svg {
        display: block;
        width: 19px;
        height: 19px;
      }

      /* Имя полностью помещается: арабская подпись и полумесяц на второй строке */
      .shell[data-theme] .post-author-meta.special-post-author-meta {
        overflow: visible !important;
      }

      .shell[data-theme] .special-post-author-meta > small {
        display: none !important;
      }

      .shell[data-theme] .posttop .post-author-meta > b.special-author-name {
        display: block !important;
        width: 100% !important;
        max-width: 100% !important;
        overflow: visible !important;
        text-overflow: clip !important;
        white-space: normal !important;
        line-height: 1.15 !important;
      }

      .shell[data-theme] .special-author-name > .member-name-special {
        display: inline-grid !important;
        grid-template-columns: auto auto;
        grid-template-rows: auto auto;
        justify-content: start;
        justify-items: start;
        align-items: center;
        gap: 1px 4px !important;
        width: max-content;
        max-width: 100% !important;
        min-width: 0 !important;
        overflow: visible !important;
        white-space: normal !important;
        vertical-align: middle;
      }

      .shell[data-theme] .special-author-name .member-name-text {
        grid-column: 1 / -1;
        grid-row: 1;
        display: block !important;
        max-width: 100% !important;
        min-width: 0 !important;
        overflow: visible !important;
        white-space: normal !important;
        overflow-wrap: normal !important;
        color: #C99A32 !important;
        font-size: 12px !important;
        font-weight: 800 !important;
        line-height: 1.15 !important;
        letter-spacing: -0.3px !important;
        text-overflow: clip !important;
      }

      .shell[data-theme] .special-author-name .member-name-crescent {
        grid-column: 1;
        grid-row: 2;
        color: #C99A32 !important;
        font-size: 12px !important;
        line-height: 1 !important;
      }

      .shell[data-theme] .special-author-name .member-name-arabic {
        grid-column: 2;
        grid-row: 2;
        color: #C99A32 !important;
        font-size: 10px !important;
        font-weight: 800 !important;
        line-height: 1.1 !important;
        white-space: nowrap !important;
      }

      .shell[data-theme] .comment-author-line > strong.special-author-name {
        display: block !important;
        flex: 0 0 100% !important;
        width: 100% !important;
        max-width: 100% !important;
        overflow: visible !important;
        text-overflow: clip !important;
        white-space: normal !important;
      }

      .shell[data-theme] .comment-author-line > strong.special-author-name + small {
        margin-top: 1px;
      }

      @media (max-width: 380px) {
        .shell[data-theme] .posttop .post-author-meta > b.special-author-name,
        .shell[data-theme] .comment-author-line > strong.special-author-name {
          font-size: 11px !important;
        }
        .shell[data-theme] .special-author-name .member-name-text {
          font-size: 11px !important;
          letter-spacing: -0.35px !important;
        }
      }

    `}</style>

      {/* Заставка первоначальной загрузки приложения */}
      {isAppLoading && (
        <div
          className="launch-splash"
          role="status"
          aria-live="polite"
          style={{
            position: 'fixed',
            inset: 0,
            zIndex: 999999,
            width: '100%',
            height: '100%',
            minHeight: '100dvh',
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            justifyContent: 'center',
            boxSizing: 'border-box',
            padding: '24px',
            paddingTop: 'max(24px, env(safe-area-inset-top))',
            paddingBottom: 'max(24px, env(safe-area-inset-bottom))',
            background: 'var(--app-background, var(--tg-theme-bg-color, #f3eee5))',
            color: 'var(--ink, #6f5c46)',
            overflow: 'hidden'
          }}
        >
          <style>
            {`
              @keyframes tusbihunLogoPulse {
                0%, 100% {
                  transform: scale(1);
                  opacity: 1;
                }
                50% {
                  transform: scale(1.055);
                  opacity: 0.84;
                }
              }

              @keyframes tusbihunSpinner {
                to {
                  transform: rotate(360deg);
                }
              }

              @keyframes tusbihunTextFade {
                0%, 100% {
                  opacity: 0.55;
                }
                50% {
                  opacity: 1;
                }
              }

              @keyframes tusbihunBar {
                0% {
                  transform: translateX(-120%);
                }
                100% {
                  transform: translateX(250%);
                }
              }
            `}
          </style>

          {/* Арабская буква по центру */}
          <div
            style={{
              width: 112,
              height: 112,
              flexShrink: 0,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              borderRadius: 32,
              background: 'var(--surface, rgba(255, 255, 255, 0.72))',
              border: '1px solid var(--line, rgba(120, 97, 68, 0.12))',
              boxShadow: '0 14px 40px rgba(80, 60, 35, 0.10)',
              color: 'var(--accent-strong, #88745b)',
              fontFamily: '"Noto Naskh Arabic", "Amiri", Georgia, serif',
              fontSize: 76,
              lineHeight: 1,
              animation: 'tusbihunLogoPulse 2.2s ease-in-out infinite'
            }}
          >
            ت
          </div>

          {/* Название приложения */}
          <h1
            style={{
              margin: '28px 0 8px',
              color: 'var(--ink, #6f5c46)',
              fontFamily: 'Georgia, serif',
              fontSize: 23,
              fontWeight: 600,
              letterSpacing: 0.2,
              textAlign: 'center'
            }}
          >
            Тусбихун аля хайр
          </h1>

          <p
            style={{
              margin: 0,
              color: 'var(--muted, #97866f)',
              fontSize: 14,
              textAlign: 'center',
              animation: 'tusbihunTextFade 2s ease-in-out infinite'
            }}
          >
            Подготавливаем пространство…
          </p>

          {/* Круговой индикатор загрузки */}
          <div
            aria-hidden="true"
            style={{
              width: 34,
              height: 34,
              marginTop: 30,
              borderRadius: '50%',
              border: '3px solid var(--line, rgba(136, 116, 91, 0.18))',
              borderTopColor: 'var(--accent-strong, #88745b)',
              boxSizing: 'border-box',
              animation: 'tusbihunSpinner 0.9s linear infinite'
            }}
          />

          {/* Нижняя подпись */}
          <div
            style={{
              position: 'absolute',
              left: 20,
              right: 20,
              bottom: 'max(28px, env(safe-area-inset-bottom))',
              color: 'var(--muted, #a99b87)',
              fontSize: 10,
              letterSpacing: 2,
              textAlign: 'center'
            }}
          >
            ПРОСТРАНСТВО СЛОВ И СМЫСЛОВ
          </div>
        </div>
      )}

      <header>
        <svg className="header-flourish" viewBox="0 0 220 92" aria-hidden="true">
          <g fill="none" stroke="currentColor" strokeWidth="1.15" strokeLinecap="round" opacity="0.62">
            <path d="M218 88 C185 70 182 38 151 16 C137 6 120 5 105 13" />
            <path d="M193 75 C177 61 171 43 159 29 C148 17 137 15 126 18" />
            <path d="M178 63 C190 48 190 34 180 24 C168 12 156 14 150 25 C144 36 151 45 163 45 C172 44 175 37 171 31" />
            <path d="M151 17 C144 8 133 6 125 10 C117 14 118 23 126 28 C134 32 141 26 137 20" />
            <path d="M201 82 C200 67 210 58 219 55" />
            <path d="M184 69 C170 71 163 81 164 90 C178 91 187 84 184 69Z" />
            <path d="M159 45 C146 43 138 49 136 59 C149 64 159 58 159 45Z" />
            <path d="M126 19 C115 13 105 16 101 26 C112 34 123 30 126 19Z" />
            <path d="M214 54 C202 49 194 54 192 64 C204 70 214 65 214 54Z" />
          </g>
        </svg>
        <div className="brand">
          <span className="mark" lang="ar" dir="rtl">
            <span className="mark-letter">ت</span>
          </span>
          <div>
            <b>Тусбихун аля хайр</b>
            <small>пространство слов и смыслов</small>
          </div>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <button
            className="theme-toggle"
            onClick={() => setTheme(current => current === 'light' ? 'dark' : 'light')}
            aria-label={theme === 'light' ? 'Включить тёмную тему' : 'Включить светлую тему'}
            title={theme === 'light' ? 'Тёмная тема' : 'Светлая тема'}
          >
            {theme === 'light' ? <Moon size={18} /> : <Sun size={18} />}
          </button>
          <button className="bare" aria-label="Уведомления">
            <Bell />
          </button>
        </div>
      </header>

      <main>

        {tab === 'Лента' && (
          <>
            <div className="heading">
              <div>
                <small>СЕГОДНЯ В СООБЩЕСТВЕ</small>
                <h2>Лента</h2>
              </div>

              <button
                className="outline"
                onClick={() => setTab('Создать')}
              >
                <Plus size={15} /> Написать
              </button>
            </div>

            {publishSuccess && (
              <p style={{ color: 'green' }}>
                {publishSuccess}
              </p>
            )}
          </>
        )}

        {tab === 'Поиск' && (
          <>
            <div className="heading">
              <div>
                <small>НАЙТИ СВОЁ</small>
                <h2>Поиск</h2>
              </div>
            </div>

            <div className="search">
              <Search />
              <input
                placeholder="Автор, книга или слова..."
                value={query}
                onChange={e => setQuery(e.target.value)}
              />
            </div>
          </>
        )}

        {(tab === 'Лента' || tab === 'Поиск') && (
          <>
            <div className="chips">
              {[
                'Все', 'Поэзия', 'Проза', 'Цитаты',
                'Мысли', 'Любовь', 'Философия', 'Литература'
              ].map(c => (
                <button
                  className={cat === c ? 'chip active' : 'chip'}
                  onClick={() => setCat(c)}
                  key={c}
                >
                  {c}
                </button>
              ))}
            </div>

            {feedLoading && (
              <p className="hint">Загружаем публикации...</p>
            )}

            {feedError && (
              <p style={{
                color: '#b42318',
                overflowWrap: 'anywhere'
              }}>
                Ошибка загрузки ленты: {feedError}
              </p>
            )}

            {likeError && (
              <p style={{
                color: '#b42318',
                overflowWrap: 'anywhere'
              }}>
                {likeError}
              </p>
            )}

            {bookmarkError && (
              <p style={{
                color: '#b42318',
                overflowWrap: 'anywhere'
              }}>
                {bookmarkError}
              </p>
            )}

            {postActionError && (
              <p style={{
                color: '#b42318',
                overflowWrap: 'anywhere'
              }}>
                {postActionError}
              </p>
            )}

            {postActionSuccess && (
              <p style={{ color: 'green' }}>
                {postActionSuccess}
              </p>
            )}

            {!feedLoading && !feedError && shown.length === 0 && (
              <div className="empty">
                <BookOpen />
                <b>Пока нет публикаций</b>
                <p>Стань первым, кто поделится своей мыслью!</p>

                <button
                  className="primary"
                  onClick={() => setTab('Создать')}
                >
                  <Plus size={16} /> Написать публикацию
                </button>
              </div>
            )}

            <div className="feed">
              {shown.map(renderPostCard)}
            </div>
          </>
        )}

        {tab === 'Создать' && (
          <section className="panel">
            <small>ТВОИ СЛОВА</small>
            <h2>Новая публикация</h2>

            <p className="hint">
              Автор: <strong>
                {renderMemberName(
                  profile?.display_name ||
                  [profile?.first_name, profile?.last_name]
                    .filter(Boolean)
                    .join(' ') ||
                  (profile?.username ? `@${profile.username}` : '') ||
                  telegramName ||
                  'Загружаем профиль...'
                )}
              </strong>
            </p>

            <section className="post-composer-card" aria-label="Поле для новой публикации">
              <div className="post-composer-heading">
                <div>
                  <span className="composer-caption">ТВОЯ МЫСЛЬ, ТВОИ СЛОВА</span>
                  <span className="post-composer-subtitle">Пусть здесь останется что-то важное</span>
                </div>
                <span className="post-composer-emblem" aria-hidden="true">
                  <Pencil size={18} />
                </span>
              </div>
              <label className="post-composer-label" htmlFor="post-composer-text">
                <textarea
                  id="post-composer-text"
                  className="post-composer-input"
                  rows={7}
                  value={draft}
                  onChange={e => setDraft(e.target.value)}
                  placeholder="Напиши стихотворение, мысль или цитату..."
                  maxLength={5000}
                />
              </label>
              <div className="composer-footer post-composer-footer">
                <span className="composer-counter">Только твои слова</span>
                <span className="composer-counter">{draft.length} / 5000</span>
              </div>
            </section>

            <div className="uploadarea">
              <label className="uploadbutton">
                <ImagePlus size={18} />
                {draftImage ? 'Выбрать другое фото' : 'Добавить фотографию'}

                <input
                  className="fileinput"
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  onChange={e => {
                    choosePhoto(e.target.files?.[0]);
                    e.target.value = '';
                  }}
                />
              </label>

              {photo && (
                <div className="previewwrap">
                  <img
                    src={photo}
                    alt="Предпросмотр публикации"
                  />

                  <button
                    className="removephoto"
                    onClick={removeDraftPhoto}
                    aria-label="Удалить фотографию"
                    disabled={publishing}
                  >
                    <Trash2 size={16} />
                  </button>
                </div>
              )}

              <p className="hint">
                JPG, PNG или WebP. Максимальный размер — 10 МБ.
                Фотография будет сохранена в Supabase Storage.
              </p>
            </div>

            {publishError && (
              <p style={{
                color: '#b42318',
                overflowWrap: 'anywhere'
              }}>
                {publishError}
              </p>
            )}

            <button
              className="primary"
              disabled={publishing || !draft.trim() || profileLoading || !profile}
              onClick={publish}
            >
              <Send size={16} />
              {publishing ? 'Публикуем...' : 'Опубликовать'}
            </button>
          </section>
        )}

        {tab === 'Подборки' && (
          <section className="panel">
            <small>СОХРАНЯЙ ВАЖНОЕ</small>
            <h2>Твои подборки</h2>

            <p className="hint">
              Здесь находятся публикации, которые ты сохранил.
            </p>

            {feedLoading && (
              <p className="hint">Загружаем сохранённые публикации...</p>
            )}

            {bookmarkError && (
              <p style={{
                color: '#b42318',
                overflowWrap: 'anywhere'
              }}>
                {bookmarkError}
              </p>
            )}

            {!feedLoading && savedPosts.length === 0 && (
              <div className="empty">
                <Bookmark />
                <b>Пока ничего не сохранено</b>
                <p>
                  Возвращайся в ленту и нажимай «Сохранить»
                  под понравившимися публикациями.
                </p>

                <button
                  className="primary"
                  onClick={() => setTab('Лента')}
                >
                  <BookOpen size={16} />
                  Открыть ленту
                </button>
              </div>
            )}

            <div className="feed">
              {savedPosts.map(renderPostCard)}
            </div>
          </section>
        )}

        {tab === 'Профиль' && (
          <section className="panel center">
            <small>ТВОЁ ПРОСТРАНСТВО</small>

            <div>
              {avatarPreview || profile?.avatar_url ? (
                <img
                  src={avatarPreview || profile?.avatar_url || ''}
                  alt="Фото профиля"
                  style={{
                    width: 120,
                    height: 120,
                    borderRadius: '50%',
                    objectFit: 'cover',
                    margin: '20px auto',
                    display: 'block'
                  }}
                />
              ) : (
                <div className="profilemark">ت</div>
              )}
            </div>

            {profile && (
              <>
                <label className="uploadbutton">
                  <ImagePlus size={18} />
                  {avatarFile
                    ? 'Выбрать другое фото'
                    : 'Изменить фотографию'}

                  <input
                    className="fileinput"
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    disabled={avatarSaving}
                    onChange={e => {
                      chooseAvatar(e.target.files?.[0]);
                      e.target.value = '';
                    }}
                  />
                </label>

                <p className="hint">
                  JPG, PNG или WebP. Максимум 5 МБ.
                </p>

                {avatarFile && (
                  <div>
                    <button
                      className="primary"
                      onClick={saveAvatar}
                      disabled={avatarSaving}
                    >
                      <Save size={16} />
                      {avatarSaving ? 'Загружаем...' : 'Сохранить фотографию'}
                    </button>

                    <button
                      className="outline"
                      onClick={cancelAvatar}
                      disabled={avatarSaving}
                    >
                      Отмена
                    </button>
                  </div>
                )}

                {avatarError && (
                  <p style={{ color: '#b42318' }}>
                    {avatarError}
                  </p>
                )}

                {avatarSuccess && (
                  <p style={{ color: 'green' }}>
                    {avatarSuccess}
                  </p>
                )}
              </>
            )}

            {!isEditing ? (
              <>
                <h2>
                  {renderMemberName(
                    profile?.display_name ||
                    [profile?.first_name, profile?.last_name]
                      .filter(Boolean)
                      .join(' ') ||
                    'Мой профиль'
                  )}
                </h2>

                <p>
                  {profile?.username
                    ? `@${profile.username}`
                    : telegramName || 'Имя пока не получено'}
                </p>

                {profile?.bio && <p>{profile.bio}</p>}

                {profile && (
                  <>
                    <p>Роль: {profile.role}</p>

                    <button
                      className="primary"
                      onClick={startEditing}
                    >
                      <Pencil size={16} />
                      Редактировать профиль
                    </button>
                  </>
                )}
              </>
            ) : (
              <>
                <h2>Редактирование профиля</h2>

                <label>
                  Отображаемое имя
                  <input
                    value={editDisplayName}
                    onChange={e => setEditDisplayName(e.target.value)}
                    placeholder="Твоё имя или псевдоним"
                    maxLength={60}
                  />
                </label>

                <label>
                  О себе
                  <textarea
                    className="profile-bio-input"
                    rows={4}
                    value={editBio}
                    onChange={e => setEditBio(e.target.value)}
                    placeholder="Расскажи немного о себе..."
                    maxLength={300}
                  />
                </label>

                <p className="hint">
                  {editBio.length}/300 символов
                </p>

                <button
                  className="primary"
                  disabled={profileSaving || !editDisplayName.trim()}
                  onClick={saveProfile}
                >
                  <Save size={16} />
                  {profileSaving ? 'Сохраняем...' : 'Сохранить'}
                </button>

                <button
                  className="outline"
                  disabled={profileSaving}
                  onClick={() => {
                    setIsEditing(false);
                    setProfileSaveError('');
                  }}
                >
                  Отмена
                </button>

                {profileSaveError && (
                  <p style={{ color: '#b42318' }}>
                    {profileSaveError}
                  </p>
                )}
              </>
            )}

            {profileLoading && <p>Загружаем профиль...</p>}

            {profileError && (
              <div style={{
                color: '#b42318',
                overflowWrap: 'anywhere'
              }}>
                <b>Ошибка загрузки профиля</b>
                <p>{profileError}</p>
              </div>
            )}

            <p>Рады видеть тебя в Тусбихун аля хайр!</p>
          </section>
        )}

        {tab === 'Админ' && (
          <section className="panel">
            {!isAdmin ? (
              <>
                <h2>Доступ запрещён</h2>
                <p className="hint">
                  Эта страница доступна только администраторам сообщества.
                </p>

                <button
                  className="outline"
                  onClick={() => setTab('Лента')}
                >
                  Вернуться в ленту
                </button>
              </>
            ) : (
              <>
                <small>УПРАВЛЕНИЕ СООБЩЕСТВОМ</small>

                <h2>
                  <ShieldCheck size={24} />
                  Панель администратора
                </h2>

                <p className="hint">
                  Твоя роль: <strong>{profile?.role}</strong>
                </p>

                <div style={{
                  display: 'grid',
                  gridTemplateColumns: 'repeat(2, minmax(0, 1fr))',
                  gap: 10,
                  margin: '18px 0'
                }}>
                  <div style={{
                    padding: 14,
                    borderRadius: 12,
                    background: 'rgba(0,0,0,0.04)'
                  }}>
                    <Users size={20} />
                    <p style={{ margin: '8px 0 0' }}>
                      Участников
                    </p>
                    <strong style={{ fontSize: 22 }}>
                      {adminMembers.length}
                    </strong>
                  </div>

                  <div style={{
                    padding: 14,
                    borderRadius: 12,
                    background: 'rgba(0,0,0,0.04)'
                  }}>
                    <BookOpen size={20} />
                    <p style={{ margin: '8px 0 0' }}>
                      Публикаций
                    </p>
                    <strong style={{ fontSize: 22 }}>
                      {posts.length}
                    </strong>
                  </div>
                </div>

                {adminMessage && (
                  <p style={{
                    color: 'green',
                    overflowWrap: 'anywhere'
                  }}>
                    {adminMessage}
                  </p>
                )}

                {adminError && (
                  <p style={{
                    color: '#b42318',
                    overflowWrap: 'anywhere'
                  }}>
                    {adminError}
                  </p>
                )}

                <div style={{ marginTop: 24 }}>
                  <div className="heading">
                    <div>
                      <small>ПОЛЬЗОВАТЕЛИ СООБЩЕСТВА</small>
                      <h2>Участники</h2>
                    </div>

                    <button
                      className="outline"
                      onClick={() => void refreshAdminMembers()}
                      disabled={adminMembersLoading}
                    >
                      <RefreshCw size={15} />
                      {adminMembersLoading ? 'Загружаем...' : 'Обновить'}
                    </button>
                  </div>

                  <input
                    value={memberSearch}
                    onChange={e => setMemberSearch(e.target.value)}
                    placeholder="Поиск участника..."
                    style={{
                      width: '100%',
                      marginBottom: 14
                    }}
                  />

                  {adminMembersLoading && (
                    <p className="hint">Загружаем участников...</p>
                  )}

                  {!adminMembersLoading && filteredAdminMembers.length === 0 && (
                    <div className="empty">
                      <Users />
                      <b>Участники не найдены</b>
                    </div>
                  )}

                  <div style={{
                    display: 'grid',
                    gap: 12
                  }}>
                    {filteredAdminMembers.map(member => {
                      const blocked = isBlockedStatus(member.status);

                      const isProtected =
                        member.id === profile?.id ||
                        member.role === 'SUPER_ADMIN';

                      const isBusy = memberActionId === member.id;

                      const pendingAction =
                        memberAction?.userId === member.id
                          ? memberAction.action
                          : null;

                      return (
                        <div
                          key={member.id}
                          style={{
                            padding: 12,
                            border: '1px solid rgba(0,0,0,0.10)',
                            borderRadius: 12
                          }}
                        >
                          <div style={{
                            display: 'flex',
                            gap: 10,
                            alignItems: 'center'
                          }}>
                            {member.avatar_url ? (
                              <img
                                src={member.avatar_url}
                                alt=""
                                style={{
                                  width: 42,
                                  height: 42,
                                  borderRadius: '50%',
                                  objectFit: 'cover',
                                  flexShrink: 0
                                }}
                              />
                            ) : (
                              <div
                                className="avatar"
                                style={{
                                  width: 42,
                                  height: 42,
                                  minWidth: 42,
                                  display: 'flex',
                                  alignItems: 'center',
                                  justifyContent: 'center'
                                }}
                              >
                                {memberDisplayName(member)[0] || 'У'}
                              </div>
                            )}

                            <div style={{
                              minWidth: 0,
                              flex: 1
                            }}>
                              <strong style={{
                                display: 'block',
                                overflowWrap: 'anywhere'
                              }}>
                                {renderMemberName(memberDisplayName(member))}
                              </strong>

                              <small className="hint">
                                {member.username
                                  ? `@${member.username}`
                                  : 'Без username'}
                              </small>
                            </div>
                          </div>

                          <div style={{
                            display: 'flex',
                            gap: 8,
                            flexWrap: 'wrap',
                            marginTop: 10
                          }}>
                            <span className="chip">
                              {member.role}
                            </span>

                            <span className="chip">
                              {blocked ? 'Заблокирован' : 'Активен'}
                            </span>
                          </div>

                          {isProtected ? (
                            <p className="hint" style={{ marginBottom: 0 }}>
                              {member.role === 'SUPER_ADMIN'
                                ? 'Главный администратор защищён.'
                                : 'Это твой аккаунт.'}
                            </p>
                          ) : (
                            <>
                              {pendingAction && (
                                <div style={{
                                  marginTop: 12,
                                  padding: 10,
                                  borderRadius: 8,
                                  background: 'rgba(0,0,0,0.04)'
                                }}>
                                  <strong>
                                    {pendingAction === 'block'
                                      ? 'Заблокировать этого участника?'
                                      : 'Разблокировать этого участника?'}
                                  </strong>

                                  <div style={{
                                    display: 'flex',
                                    gap: 8,
                                    marginTop: 10,
                                    flexWrap: 'wrap'
                                  }}>
                                    <button
                                      className="primary"
                                      disabled={isBusy}
                                      onClick={() =>
                                        void changeMemberStatus(
                                          member.id,
                                          pendingAction
                                        )
                                      }
                                    >
                                      {isBusy
                                        ? 'Выполняем...'
                                        : 'Подтвердить'}
                                    </button>

                                    <button
                                      className="outline"
                                      disabled={isBusy}
                                      onClick={() => setMemberAction(null)}
                                    >
                                      Отмена
                                    </button>
                                  </div>
                                </div>
                              )}

                              {!pendingAction && (
                                <button
                                  className="outline"
                                  style={{ marginTop: 12 }}
                                  disabled={isBusy}
                                  onClick={() => {
                                    setAdminError('');
                                    setMemberAction({
                                      userId: member.id,
                                      action: blocked ? 'unblock' : 'block'
                                    });
                                  }}
                                >
                                  {blocked ? (
                                    <>
                                      <CheckCircle size={15} />
                                      Разблокировать
                                    </>
                                  ) : (
                                    <>
                                      <Ban size={15} />
                                      Заблокировать
                                    </>
                                  )}
                                </button>
                              )}
                            </>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>

                <div style={{ marginTop: 30 }}>
                  <div className="heading">
                    <div>
                      <small>КОНТРОЛЬ КОНТЕНТА</small>
                      <h2>Модерация публикаций</h2>
                    </div>
                  </div>

                  {posts.length === 0 ? (
                    <div className="empty">
                      <BookOpen />
                      <b>Публикаций пока нет</b>
                    </div>
                  ) : (
                    <div style={{
                      display: 'grid',
                      gap: 12
                    }}>
                      {posts.map(post => (
                        <div
                          key={post.id}
                          style={{
                            border: '1px solid rgba(0,0,0,0.10)',
                            padding: 12,
                            borderRadius: 12
                          }}
                        >
                          <div style={{
                            display: 'flex',
                            gap: 9,
                            alignItems: 'center'
                          }}>
                            {post.authorAvatar ? (
                              <img
                                src={post.authorAvatar}
                                alt=""
                                style={{
                                  width: 34,
                                  height: 34,
                                  borderRadius: '50%',
                                  objectFit: 'cover'
                                }}
                              />
                            ) : (
                              <span className="avatar">
                                {post.author[0] || 'У'}
                              </span>
                            )}

                            <div style={{ minWidth: 0 }}>
                              <strong>{renderMemberName(post.author)}</strong>
                              <small style={{ display: 'block' }}>
                                {post.category}
                              </small>
                            </div>
                          </div>

                          {post.image && (
                            <img
                              src={post.image}
                              alt="Фотография публикации"
                              style={{
                                width: '100%',
                                maxHeight: 220,
                                objectFit: 'cover',
                                borderRadius: 10,
                                marginTop: 10
                              }}
                            />
                          )}

                          <p style={{
                            whiteSpace: 'pre-wrap',
                            overflowWrap: 'anywhere'
                          }}>
                            {post.text.length > 350
                              ? `${post.text.slice(0, 350)}...`
                              : post.text}
                          </p>

                          <small className="hint">
                            Лайков: {post.likes} · Комментариев: {post.comments}
                          </small>

                          {confirmAdminPostId === post.id ? (
                            <div style={{
                              marginTop: 12,
                              padding: 10,
                              borderRadius: 8,
                              background: 'rgba(180,35,24,0.07)'
                            }}>
                              <strong>Удалить эту публикацию?</strong>

                              <p className="hint">
                                Публикация, её лайки, комментарии и сохранения будут удалены.
                              </p>

                              <div style={{
                                display: 'flex',
                                gap: 8,
                                flexWrap: 'wrap'
                              }}>
                                <button
                                  className="primary"
                                  disabled={adminDeletingPostId === post.id}
                                  onClick={() => void adminDeletePost(post.id)}
                                >
                                  <Trash2 size={15} />
                                  {adminDeletingPostId === post.id
                                    ? 'Удаляем...'
                                    : 'Да, удалить'}
                                </button>

                                <button
                                  className="outline"
                                  disabled={adminDeletingPostId === post.id}
                                  onClick={() => setConfirmAdminPostId(null)}
                                >
                                  Отмена
                                </button>
                              </div>
                            </div>
                          ) : (
                            <button
                              className="outline"
                              style={{ marginTop: 10 }}
                              onClick={() => {
                                setConfirmAdminPostId(post.id);
                                setAdminError('');
                                setAdminMessage('');
                              }}
                              disabled={adminDeletingPostId !== null}
                            >
                              <Trash2 size={15} />
                              Удалить публикацию
                            </button>
                          )}
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </>
            )}
          </section>
        )}
      </main>

      <nav className="bottom-island" aria-label="Основная навигация">
        {([
          { t: 'Лента' as Tab, I: House },
          { t: 'Поиск' as Tab, I: Search },
          { t: 'Создать' as Tab, I: Plus },
          { t: 'Подборки' as Tab, I: BookmarkCheck },
          { t: 'Профиль' as Tab, I: CircleUserRound }
        ]).map(({ t, I }) => (
          <button
            className={`nav-item ${tab === t ? 'selected' : ''} ${t === 'Создать' ? 'nav-create' : ''}`}
            data-tab={t}
            aria-label={t}
            aria-current={tab === t ? 'page' : undefined}
            key={t}
            onClick={() => setTab(t)}
          >
            <I size={t === 'Создать' ? 23 : 21} strokeWidth={1.8} />
            <span>{t}</span>
          </button>
        ))}
      </nav>

      {/* Кнопка администратора видна только администраторам */}
      {isAdmin && (
        <button
          className="admin"
          title="Панель администратора"
          onClick={() => {
            setAdminError('');
            setAdminMessage('');
            setTab('Админ');
          }}
        >
          <ShieldCheck size={17} />
        </button>
      )}

      <footer>ТУСБИХУН АЛЯ ХАЙР · ПРОТОТИП 0.2</footer>
    </div>
  );
}
