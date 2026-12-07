import { Transform } from 'class-transformer';
import { IsIn, IsInt, IsString, Length, Max, MaxLength, Min } from 'class-validator';

export type TaskStatus = 'todo' | 'done';

export class CreateTaskDto {
  @Transform(({ value }: { value: unknown }) => typeof value === 'string' ? value.trim() : value)
  @IsString()
  @Length(1, 120)
  title!: string;

  @IsString()
  @MaxLength(10000)
  body: string = '';

  @IsIn(['todo', 'done'])
  status: TaskStatus = 'todo';
}

export class UpdateTaskDto {
  @IsIn(['todo', 'done'])
  status!: TaskStatus;

  @IsInt()
  @Min(1)
  @Max(Number.MAX_SAFE_INTEGER)
  version!: number;
}
