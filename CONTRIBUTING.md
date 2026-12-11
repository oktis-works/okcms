# Contributing to OkCMS

Thank you for your interest in contributing to OkCMS! This document provides guidelines for contributing to the project.

## 📋 Code of Conduct

By participating in this project, you agree to abide by our Code of Conduct. Please be respectful and constructive in all interactions.

## 🛠️ How to Contribute

### Reporting Bugs

1. Check if the bug has already been reported in [Issues](https://github.com/oktis-works/cms/issues)
2. If not, create a new issue with:
   - Clear title and description
   - Steps to reproduce
   - Expected vs actual behavior
   - Environment details (OS, Node/Bun version, etc.)
   - Screenshots if applicable

### Suggesting Features

1. Check existing [Discussions](https://github.com/oktis-works/cms/discussions) and Issues
2. Create a new Discussion or Issue with:
   - Clear use case
   - Proposed solution
   - Alternatives considered
   - Implementation ideas (if any)

### Pull Requests

1. Fork the repository
2. Create a feature branch: `git checkout -b feat/your-feature-name`
3. Make your changes
4. Run tests and linting: `bun run test && bun run lint`
5. Commit with conventional commits: `git commit -m "feat: add amazing feature"`
6. Push to your fork: `git push origin feat/your-feature-name`
7. Create a Pull Request

## 🏗️ Development Setup

```bash
# Clone the repository
git clone https://github.com/oktis-works/cms.git
cd cms

# Install dependencies
bun install

# Start infrastructure
docker-compose up -d

# Run migrations
bun run migrate

# Seed database
bun run db:seed

# Start development
bun run dev
```

## 📁 Project Structure

```
okcms/
├── packages/
│   ├── cms/                          # Core CMS package
│   │   ├── src/
│   │   │   ├── server/               # Hono API server (16 modules)
│   │   │   ├── admin/                # React Admin SPA (16 pages)
│   │   │   ├── theme-sdk/            # Theme development SDK
│   │   │   ├── admin-sdk/            # Admin SDK
│   │   │   ├── plugin-sdk/           # Plugin SDK
│   │   │   ├── cli/                  # CLI commands
│   │   │   └── themes/default/       # Default theme
│   └── create-okcms/                 # CLI scaffolding tool
├── tests/                            # E2E tests
├── docs/                             # OpenAPI documentation
├── .github/workflows/                # CI/CD pipelines
└── docker-compose.yml
```

## 📝 Coding Standards

### TypeScript
- Use strict mode
- Prefer `interface` over `type` for object shapes
- Use `const` over `let` when possible
- Avoid `any` - use proper types
- Use Zod for runtime validation

### Code Style
- Run `bun run lint` before committing
- Run `bun run typecheck` before committing
- Use Prettier for formatting
- Follow existing patterns in the codebase

### Git Commits

Follow [Conventional Commits](https://www.conventionalcommits.org/):

```
<type>(<scope>): <description>

[optional body]

[optional footer]
```

Types:
- `feat`: New feature
- `fix`: Bug fix
- `docs`: Documentation only
- `style`: Formatting, missing semicolons, etc.
- `refactor`: Code change that neither fixes a bug nor adds a feature
- `perf`: Performance improvement
- `test`: Adding missing tests
- `chore`: Maintenance tasks

Examples:
```
feat(auth): add password reset functionality
fix(content): resolve slug uniqueness bug
docs(api): update authentication endpoints
chore(deps): update dependencies
```

## 🧪 Testing

### Unit Tests
```bash
# Run all tests
bun run test

# Run with coverage
bun run test --coverage

# Watch mode
bun run test:watch
```

### Integration Tests
```bash
bun run test:integration
```

### E2E Tests
```bash
bun run test:e2e
```

### Visual Regression
```bash
bun run test:visual
```

## 📦 Release Process

Releases are automated via GitHub Actions when a version tag is pushed:

```bash
# Bump version
bun run sync-version:patch  # or :minor, :major

# Build
bun run build

# Commit and tag
git commit -am "chore(release): v1.0.1"
git tag v1.0.1
git push origin main --tags
```

GitHub Actions will:
1. Build all packages
2. Sync versions
2. Publish to npm (core + CLI)
3. Create GitHub Release with changelog

## 📚 Documentation

- Keep README.md updated
- Update API docs for endpoint changes
- Update CHANGELOG.md for releases
- Add JSDoc comments for public APIs

## 💬 Getting Help

- [GitHub Discussions](https://github.com/oktis-works/cms/discussions) - Questions and ideas
- [GitHub Issues](https://github.com/oktis-works/cms/issues) - Bug reports and feature requests
- [Discord](https://discord.gg/okcms) - Real-time chat
- [Documentation](https://docs.okcms.dev) - Full documentation

## 📄 License

By contributing, you agree that your contributions will be licensed under the MIT License.