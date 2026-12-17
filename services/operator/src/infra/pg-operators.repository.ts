import {
  ConflictError,
  NotFoundError,
} from "@parking/grpc-kit";
import type { Pool } from "pg";
import type { OperatorsRepository } from "../domain/ports.js";
import type {
  CreateOperatorInput,
  Governorate,
  Membership,
  MemberRole,
  Operator,
  OperatorStatus,
  UpdateOperatorInput,
} from "../domain/operator.types.js";

interface PostgresError {
  readonly code?: string;
  readonly constraint?: string;
}

interface GovernorateRow {
  readonly code: string;
  readonly name_en: string;
  readonly name_ar: string;
}

interface OperatorRow {
  readonly id: string;
  readonly slug: string;
  readonly name_ar: string;
  readonly name_en: string;
  readonly governorate_code: string;
  readonly contact_phone: string;
  readonly brand_color: string;
  readonly logo_url: string | null;
  readonly default_language: "ar" | "en";
  readonly max_reservation_minutes: number;
  readonly status: OperatorStatus;
  readonly created_at: Date;
}

interface MembershipRow {
  readonly operator_id: string;
  readonly user_id: string;
  readonly role: MemberRole;
  readonly created_at: Date;
}

export class PgOperatorsRepository implements OperatorsRepository {
  public constructor(private readonly pool: Pool) {}

  public async listGovernorates(): Promise<Governorate[]> {
    const result = await this.pool.query<GovernorateRow>(
      "SELECT code, name_en, name_ar FROM governorates ORDER BY code",
    );
    return result.rows.map(mapGovernorate);
  }

  public async governorateExists(code: string): Promise<boolean> {
    const result = await this.pool.query(
      "SELECT 1 FROM governorates WHERE code = $1",
      [code],
    );
    return result.rowCount !== null && result.rowCount > 0;
  }

  public async createWithOwner(input: CreateOperatorInput): Promise<Operator> {
    const client = await this.pool.connect();
    try {
      await client.query("BEGIN");
      const result = await client.query<OperatorRow>(
        `INSERT INTO operators
          (slug, name_ar, name_en, governorate_code, contact_phone)
         VALUES ($1, $2, $3, $4, $5)
         RETURNING *`,
        [
          input.slug,
          input.nameAr,
          input.nameEn,
          input.governorateCode,
          input.contactPhone,
        ],
      );
      const operator = mapOperator(result.rows[0]);
      await client.query(
        `INSERT INTO operator_members (operator_id, user_id, role)
         VALUES ($1, $2, 'OWNER')`,
        [operator.id, input.ownerUserId],
      );
      await client.query("COMMIT");
      return operator;
    } catch (error: unknown) {
      await client.query("ROLLBACK");
      throw translatePostgresError(error);
    } finally {
      client.release();
    }
  }

  public async findBySlug(slug: string): Promise<Operator | null> {
    return this.findOne("SELECT * FROM operators WHERE slug = $1", [slug]);
  }

  public async findById(id: string): Promise<Operator | null> {
    return this.findOne("SELECT * FROM operators WHERE id = $1", [id]);
  }

  public async list(governorateCode?: string): Promise<Operator[]> {
    const query = governorateCode
      ? "SELECT * FROM operators WHERE governorate_code = $1 ORDER BY created_at"
      : "SELECT * FROM operators ORDER BY created_at";
    const params = governorateCode ? [governorateCode] : [];
    const result = await this.pool.query<OperatorRow>(query, params);
    return result.rows.map(mapOperator);
  }

  public async update(input: UpdateOperatorInput): Promise<Operator> {
    const result = await this.pool.query<OperatorRow>(
      `UPDATE operators SET
         name_ar = $2, name_en = $3, contact_phone = $4, brand_color = $5,
         logo_url = $6, default_language = $7, max_reservation_minutes = $8
       WHERE id = $1
       RETURNING *`,
      [
        input.operatorId,
        input.nameAr,
        input.nameEn,
        input.contactPhone,
        input.brandColor,
        input.logoUrl,
        input.defaultLanguage,
        input.maxReservationMinutes,
      ],
    );
    return mapOperator(result.rows[0]);
  }

  public async setStatus(
    operatorId: string,
    status: OperatorStatus,
  ): Promise<Operator> {
    const result = await this.pool.query<OperatorRow>(
      "UPDATE operators SET status = $2 WHERE id = $1 RETURNING *",
      [operatorId, status],
    );
    return mapOperator(result.rows[0]);
  }

  public async getMembership(
    operatorId: string,
    userId: string,
  ): Promise<Membership | null> {
    const result = await this.pool.query<MembershipRow>(
      `SELECT operator_id, user_id, role, created_at
       FROM operator_members
       WHERE operator_id = $1 AND user_id = $2`,
      [operatorId, userId],
    );
    return result.rows[0] ? mapMembership(result.rows[0]) : null;
  }

  public async addMember(
    operatorId: string,
    userId: string,
    role: MemberRole,
  ): Promise<Membership> {
    try {
      const result = await this.pool.query<MembershipRow>(
        `INSERT INTO operator_members (operator_id, user_id, role)
         VALUES ($1, $2, $3)
         RETURNING operator_id, user_id, role, created_at`,
        [operatorId, userId, role],
      );
      return mapMembership(result.rows[0]);
    } catch (error: unknown) {
      throw translatePostgresError(error);
    }
  }

  private async findOne(
    query: string,
    params: string[],
  ): Promise<Operator | null> {
    const result = await this.pool.query<OperatorRow>(query, params);
    return result.rows[0] ? mapOperator(result.rows[0]) : null;
  }
}

function mapGovernorate(row: GovernorateRow): Governorate {
  return { code: row.code, nameEn: row.name_en, nameAr: row.name_ar };
}

function mapOperator(row: OperatorRow | undefined): Operator {
  if (!row) {
    throw new NotFoundError("OPERATOR_NOT_FOUND", "Operator not found");
  }
  return {
    id: row.id,
    slug: row.slug,
    nameAr: row.name_ar,
    nameEn: row.name_en,
    governorateCode: row.governorate_code,
    contactPhone: row.contact_phone,
    brandColor: row.brand_color,
    logoUrl: row.logo_url ?? "",
    defaultLanguage: row.default_language,
    maxReservationMinutes: row.max_reservation_minutes,
    status: row.status,
    createdAt: row.created_at,
  };
}

function mapMembership(row: MembershipRow | undefined): Membership {
  if (!row) {
    throw new NotFoundError("MEMBERSHIP_NOT_FOUND", "Membership not found");
  }
  return {
    operatorId: row.operator_id,
    userId: row.user_id,
    role: row.role,
    createdAt: row.created_at,
  };
}

function translatePostgresError(error: unknown): unknown {
  if (!isPostgresError(error)) {
    return error;
  }
  if (error.code === "23505" && error.constraint === "operators_slug_key") {
    return new ConflictError(
      "OPERATOR_SLUG_TAKEN",
      "Operator slug already taken",
    );
  }
  if (error.code === "23505" && error.constraint === "operator_members_pkey") {
    return new ConflictError(
      "MEMBER_ALREADY_EXISTS",
      "Member already exists",
    );
  }
  if (error.code === "23503") {
    return new NotFoundError("NOT_FOUND", "Referenced resource not found");
  }
  return error;
}

function isPostgresError(error: unknown): error is PostgresError {
  return typeof error === "object" && error !== null;
}
