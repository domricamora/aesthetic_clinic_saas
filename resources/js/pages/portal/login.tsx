import { Head, Link, useForm } from '@inertiajs/react';
import InputError from '@/components/input-error';
import PasswordInput from '@/components/password-input';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Spinner } from '@/components/ui/spinner';
import portal from '@/routes/portal';

/** The client portal sign-in: email or mobile, and a password from the front desk. */
export default function PortalLogin({ status }: { status?: string }) {
    const form = useForm({ login: '', password: '', remember: true });

    return (
        <>
            <Head title="Client sign in" />
            <section className="gutter grid min-h-[70vh] place-items-center py-16">
                <div className="w-full max-w-md">
                    <p className="eyebrow">My Aesthetic Clinic</p>
                    <h1 className="mt-3 text-4xl sm:text-5xl">Sign in</h1>
                    <p className="mt-3 text-muted-foreground">
                        See your visits, the sessions you have left, what you
                        have paid and your points.
                    </p>
                    {status && (
                        <p className="mt-6 border border-border bg-mist px-4 py-3 text-sm">
                            {status}
                        </p>
                    )}
                    <form
                        className="mt-8 grid gap-5"
                        onSubmit={(e) => {
                            e.preventDefault();
                            form.post(portal.login.store().url, {
                                onFinish: () => form.reset('password'),
                            });
                        }}
                    >
                        <div className="grid gap-2">
                            <Label htmlFor="login">
                                Email or mobile number
                            </Label>
                            <Input
                                id="login"
                                required
                                autoFocus
                                autoComplete="username"
                                value={form.data.login}
                                onChange={(e) =>
                                    form.setData('login', e.target.value)
                                }
                                placeholder="you@example.com or 0917 123 4567"
                            />
                            <InputError message={form.errors.login} />
                        </div>
                        <div className="grid gap-2">
                            <div className="flex items-center justify-between">
                                <Label htmlFor="password">Password</Label>
                                <Link
                                    href={portal.password.request().url}
                                    className="text-sm text-rose-ink underline-offset-4 hover:underline"
                                >
                                    Forgot it?
                                </Link>
                            </div>
                            <PasswordInput
                                id="password"
                                required
                                autoComplete="current-password"
                                value={form.data.password}
                                onChange={(e) =>
                                    form.setData('password', e.target.value)
                                }
                            />
                            <InputError message={form.errors.password} />
                        </div>
                        <label className="flex items-center gap-2 text-sm">
                            <input
                                type="checkbox"
                                checked={form.data.remember}
                                onChange={(e) =>
                                    form.setData('remember', e.target.checked)
                                }
                            />
                            Keep me signed in on this device
                        </label>
                        <Button
                            type="submit"
                            disabled={form.processing}
                            className="h-11 bg-plum text-white hover:bg-plum-deep"
                        >
                            {form.processing && <Spinner />}
                            Sign in
                        </Button>
                        <p className="text-sm text-muted-foreground">
                            No sign-in yet? The front desk sets it up for you at
                            your next visit.
                        </p>
                    </form>
                </div>
            </section>
        </>
    );
}
