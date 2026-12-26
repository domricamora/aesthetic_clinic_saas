import { Head, Link, useForm } from '@inertiajs/react';
import InputError from '@/components/input-error';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Spinner } from '@/components/ui/spinner';
import portal from '@/routes/portal';

export default function PortalForgot({ status }: { status?: string }) {
    const form = useForm({ email: '' });

    return (
        <>
            <Head title="Reset your password" />
            <section className="gutter grid min-h-[60vh] place-items-center py-16">
                <div className="w-full max-w-md">
                    <h1 className="text-4xl">Reset your password</h1>
                    <p className="mt-3 text-muted-foreground">
                        Enter the email on your client record and we will send a
                        link. Signed in with a mobile number only? Ask the front
                        desk to reset it.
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
                            form.post(portal.password.email().url);
                        }}
                    >
                        <div className="grid gap-2">
                            <Label htmlFor="email">Email</Label>
                            <Input
                                id="email"
                                type="email"
                                required
                                autoFocus
                                value={form.data.email}
                                onChange={(e) =>
                                    form.setData('email', e.target.value)
                                }
                            />
                            <InputError message={form.errors.email} />
                        </div>
                        <Button
                            type="submit"
                            disabled={form.processing}
                            className="h-11 bg-plum text-white hover:bg-plum-deep"
                        >
                            {form.processing && <Spinner />}
                            Send the link
                        </Button>
                        <Link
                            href={portal.login().url}
                            className="text-sm text-rose-ink underline-offset-4 hover:underline"
                        >
                            Back to sign in
                        </Link>
                    </form>
                </div>
            </section>
        </>
    );
}
