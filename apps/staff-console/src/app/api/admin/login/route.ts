import { NextResponse } from 'next/server';
import { timingSafeEqual } from 'node:crypto';
import { BASE_PATH } from '../../../../lib/base-path';
import { loadConfig } from '../../../../lib/config';
import { getStaffConsoleUrl } from '../../../../lib/staff-console-origin';
import { getStaffSession } from '../../../../lib/session';
import {
  ADMIN_COOKIE_NAME,
  ADMIN_TTL_SECONDS,
  createAdminCookieValue,
} from '../../../../lib/session';

function matchesCredential(submitted: FormDataEntryValue | null, expected: string): boolean {
  if (typeof submitted !== 'string') return false;
  const submittedBuffer = Buffer.from(submitted);
  const expectedBuffer = Buffer.from(expected);
  if (submittedBuffer.length !== expectedBuffer.length) return false;
  return timingSafeEqual(submittedBuffer, expectedBuffer);
}

export async function POST(request: Request): Promise<NextResponse> {
  const session = await getStaffSession();
  if (!session) {
    return NextResponse.redirect(getStaffConsoleUrl(`${BASE_PATH}/login?next=/admin`), 303);
  }

  const formData = await request.formData();
  const config = loadConfig();
  const validUsername = matchesCredential(formData.get('username'), config.ADMIN_USERNAME);
  const validPassword = matchesCredential(formData.get('password'), config.ADMIN_PASSWORD);

  if (!validUsername || !validPassword) {
    return NextResponse.redirect(
      getStaffConsoleUrl(`${BASE_PATH}/admin?error=invalid`),
      303,
    );
  }

  const response = NextResponse.redirect(getStaffConsoleUrl(`${BASE_PATH}/admin`), 303);
  response.cookies.set(ADMIN_COOKIE_NAME, createAdminCookieValue(), {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'strict',
    path: BASE_PATH,
    maxAge: ADMIN_TTL_SECONDS,
  });
  return response;
}
