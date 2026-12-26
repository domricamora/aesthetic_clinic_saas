import { Form, Head } from '@inertiajs/react';
import InputError from '@/components/input-error';
import PasswordInput from '@/components/password-input';
import TextLink from '@/components/text-link';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Spinner } from '@/components/ui/spinner';
import { store } from '@/routes/login';
import { request } from '@/routes/password';

type Props = {
    status?: string;
    error?: string;
    canResetPassword: boolean;
    demoLogins: { role: string; email: string; password: string }[];
};

export default function Login({
    status,
    error,
    canResetPassword,
    demoLogins,
}: Props) {
    return (
        <>
            <Head title="Log in" />

            {demoLogins.length > 0 && (
                <section
                    aria-labelledby="demo-logins"
                    className="mb-8 border border-border bg-muted/40 p-4"
                >
                    <h2 id="demo-logins" className="text-sm font-medium">
                        Try the demo
                    </h2>
                    <p className="mt-1 text-sm text-muted-foreground">
                        Sign in with a demo account. Every name and figure in it
                        is fictional.
                    </p>
                    <ul className="mt-3 divide-y divide-border">
                        {demoLogins.map((login) => (
                            <li
                                key={login.email}
                                className="flex flex-wrap items-center justify-between gap-3 py-3"
                            >
                                <div className="min-w-0 text-sm">
                                    <p className="font-medium">{login.role}</p>
                                    <p className="break-all text-muted-foreground select-all">
                                        {login.email}
                                    </p>
                                    <p className="text-muted-foreground">
                                        Password{' '}
                                        <span className="font-mono text-foreground select-all">
                                            {login.password}
                                        </span>
                                    </p>
                                </div>
                                <Form {...store.form()}>
                                    {({ processing }) => (
                                        <>
                                            <input
                                                type="hidden"
                                                name="email"
                                                value={login.email}
                                            />
                                            <input
                                                type="hidden"
                                                name="password"
                                                value={login.password}
                                            />
                                            <Button
                                                type="submit"
                                                variant="outline"
                                                className="h-11 sm:h-9"
                                                disabled={processing}
                                            >
                                                {processing && <Spinner />}
                                                Sign in as{' '}
                                                {login.role.toLowerCase()}
                                            </Button>
                                        </>
                                    )}
                                </Form>
                            </li>
                        ))}
                    </ul>
                </section>
            )}

            <Form
                {...store.form()}
                resetOnSuccess={['password']}
                className="flex flex-col gap-6"
            >
                {({ processing, errors }) => (
                    <>
                        <div className="grid gap-6">
                            <div className="grid gap-2">
                                <Label htmlFor="email">Email address</Label>
                                <Input
                                    id="email"
                                    type="email"
                                    name="email"
                                    required
                                    autoFocus
                                    tabIndex={1}
                                    autoComplete="email"
                                    placeholder="email@example.com"
                                />
                                <InputError message={errors.email} />
                            </div>

                            <div className="grid gap-2">
                                <div className="flex items-center">
                                    <Label htmlFor="password">Password</Label>
                                    {canResetPassword && (
                                        <TextLink
                                            href={request()}
                                            className="ml-auto text-sm"
                                            tabIndex={5}
                                        >
                                            Forgot your password?
                                        </TextLink>
                                    )}
                                </div>
                                <PasswordInput
                                    id="password"
                                    name="password"
                                    required
                                    tabIndex={2}
                                    autoComplete="current-password"
                                    placeholder="Password"
                                />
                                <InputError message={errors.password} />
                            </div>

                            <div className="flex items-center space-x-3">
                                <Checkbox
                                    id="remember"
                                    name="remember"
                                    tabIndex={3}
                                />
                                <Label htmlFor="remember">Remember me</Label>
                            </div>

                            <Button
                                type="submit"
                                className="mt-4 w-full"
                                tabIndex={4}
                                disabled={processing}
                                data-test="login-button"
                            >
                                {processing && <Spinner />}
                                Log in
                            </Button>
                        </div>

                        <p className="text-center text-sm text-muted-foreground">
                            No account yet? Ask the clinic administrator.
                        </p>
                    </>
                )}
            </Form>

            {status && (
                <div className="mb-4 text-center text-sm font-medium text-green-600">
                    {status}
                </div>
            )}
            {error && (
                <div
                    className="mb-4 text-center text-sm font-medium text-destructive"
                    role="alert"
                >
                    {error}
                </div>
            )}
        </>
    );
}

Login.layout = {
    title: 'Welcome back',
    description: 'Sign in to the clinic desk.',
};
