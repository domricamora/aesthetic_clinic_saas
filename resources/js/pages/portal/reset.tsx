import { Head, useForm } from '@inertiajs/react';
import InputError from '@/components/input-error';
import PasswordInput from '@/components/password-input';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Spinner } from '@/components/ui/spinner';
import portal from '@/routes/portal';

export default function PortalReset({
    token,
    email,
}: {
    token: string;
    email: string;
}) {
    const form = useForm({
        token,
        email,
        password: '',
        password_confirmation: '',
    });

    return (
        <>
            <Head title="Choose a new password" />
            <section className="gutter grid min-h-[60vh] place-items-center py-16">
                <div className="w-full max-w-md">
                    <h1 className="text-4xl">Choose a new password</h1>
                    <form
                        className="mt-8 grid gap-5"
                        onSubmit={(e) => {
                            e.preventDefault();
                            form.post(portal.password.update().url, {
                                onFinish: () =>
                                    form.reset(
                                        'password',
                                        'password_confirmation',
                                    ),
                            });
                        }}
                    >
                        <div className="grid gap-2">
                            <Label htmlFor="email">Email</Label>
                            <Input
                                id="email"
                                type="email"
                                required
                                value={form.data.email}
                                onChange={(e) =>
                                    form.setData('email', e.target.value)
                                }
                            />
                            <InputError message={form.errors.email} />
                        </div>
                        <div className="grid gap-2">
                            <Label htmlFor="password">
                                New password (8 characters or more)
                            </Label>
                            <PasswordInput
                                id="password"
                                required
                                autoComplete="new-password"
                                value={form.data.password}
                                onChange={(e) =>
                                    form.setData('password', e.target.value)
                                }
                            />
                            <InputError message={form.errors.password} />
                        </div>
                        <div className="grid gap-2">
                            <Label htmlFor="password_confirmation">
                                The same again
                            </Label>
                            <PasswordInput
                                id="password_confirmation"
                                required
                                autoComplete="new-password"
                                value={form.data.password_confirmation}
                                onChange={(e) =>
                                    form.setData(
                                        'password_confirmation',
                                        e.target.value,
                                    )
                                }
                            />
                        </div>
                        <Button
                            type="submit"
                            disabled={form.processing}
                            className="h-11 bg-plum text-white hover:bg-plum-deep"
                        >
                            {form.processing && <Spinner />}
                            Save the new password
                        </Button>
                    </form>
                </div>
            </section>
        </>
    );
}
